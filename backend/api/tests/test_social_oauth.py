from unittest.mock import MagicMock, patch

import requests
from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from api.views_social import GoogleOAuthError, _validate_oauth_request

User = get_user_model()

TEST_SOCIAL_PROVIDERS = {
    'google': {
        'SCOPE': ['profile', 'email'],
        'AUTH_PARAMS': {'access_type': 'online'},
        'APP': {
            'client_id': 'test-google-client-id',
            'secret': 'test-google-client-secret',
            'key': '',
        },
    }
}


@override_settings(
    SOCIALACCOUNT_PROVIDERS=TEST_SOCIAL_PROVIDERS,
    CORS_ALLOWED_ORIGINS=['https://www.efli.sk', 'http://localhost:5173'],
    FRONTEND_URL='https://www.efli.sk',
)
class GoogleOAuthSecurityTests(APITestCase):
    def setUp(self):
        self.url = '/api/auth/google/'
        self.valid_redirect_uri = 'https://www.efli.sk/auth/google/callback'
        cache.clear()

    def tearDown(self):
        cache.clear()

    def _mock_google_responses(
        self,
        *,
        token_status=200,
        token_json=None,
        userinfo_status=200,
        userinfo_json=None,
    ):
        token_resp = MagicMock()
        token_resp.status_code = token_status
        token_resp.json.return_value = (
            token_json if token_json is not None else {'access_token': 'google-access-token'}
        )
        token_resp.text = 'raw-secret-google-error-body'

        userinfo_resp = MagicMock()
        userinfo_resp.status_code = userinfo_status
        userinfo_resp.json.return_value = (
            userinfo_json
            if userinfo_json is not None
            else {
                'id': 'google-uid-999',
                'email': 'Victim@Example.com',
                'verified_email': True,
                'given_name': 'Real',
                'family_name': 'Victim',
            }
        )
        return token_resp, userinfo_resp

    @patch('api.views_social.requests.post')
    def test_rejects_untrusted_redirect_uri_before_token_exchange(self, mock_post):
        resp = self.client.post(
            self.url,
            {
                'code': 'auth-code-123',
                'redirect_uri': 'https://evil.attacker.example/auth/google/callback',
            },
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        mock_post.assert_not_called()

    @patch('api.views_social.requests.get')
    @patch('api.views_social.requests.post')
    def test_forwards_pkce_code_verifier_and_creates_verified_new_user(self, mock_post, mock_get):
        token_resp, userinfo_resp = self._mock_google_responses()
        mock_post.return_value = token_resp
        mock_get.return_value = userinfo_resp

        resp = self.client.post(
            self.url,
            {
                'code': 'auth-code-pkce',
                'redirect_uri': self.valid_redirect_uri,
                'code_verifier': 'pkce-random-code-verifier-value-1234567890',
            },
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['is_new_user'])
        self.assertEqual(resp.data['user']['email'], 'victim@example.com')

        posted_data = mock_post.call_args.kwargs['data']
        self.assertEqual(
            posted_data['code_verifier'],
            'pkce-random-code-verifier-value-1234567890',
        )

        created_user = User.objects.get(email='victim@example.com')
        self.assertFalse(created_user.has_usable_password())
        self.assertTrue(
            EmailAddress.objects.filter(user=created_user, verified=True).exists()
        )

    @patch('api.views_social.requests.get')
    @patch('api.views_social.requests.post')
    def test_rejects_unverified_google_email_and_missing_google_id(self, mock_post, mock_get):
        token_resp, userinfo_resp = self._mock_google_responses(
            userinfo_json={
                'id': 'google-uid-111',
                'email': 'unverified@example.com',
                'verified_email': False,
            }
        )
        mock_post.return_value = token_resp
        mock_get.return_value = userinfo_resp

        unverified_resp = self.client.post(
            self.url,
            {'code': 'code-1', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(unverified_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email='unverified@example.com').exists())

        _, no_uid_resp = self._mock_google_responses(
            userinfo_json={
                'id': '',
                'email': 'nouid@example.com',
                'verified_email': True,
            }
        )
        mock_get.return_value = no_uid_resp
        missing_id_resp = self.client.post(
            self.url,
            {'code': 'code-2', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(missing_id_resp.status_code, status.HTTP_400_BAD_REQUEST)

    @patch('api.views_social.requests.get')
    @patch('api.views_social.requests.post')
    def test_prevents_account_pre_hijacking_on_unverified_local_account(self, mock_post, mock_get):
        # Attacker pre-registers victim@example.com with local password and obtains a DRF token
        pre_registered = User.objects.create_user(
            username='attacker',
            email='victim@example.com',
            password='AttackerKnownPassword123!',
            first_name='Attacker',
            last_name='Squatter',
        )
        EmailAddress.objects.create(
            user=pre_registered,
            email='victim@example.com',
            verified=False,
            primary=True,
        )
        attacker_token = Token.objects.create(user=pre_registered)

        # Real owner signs in with Google (case-insensitive email returned by Google)
        token_resp, userinfo_resp = self._mock_google_responses(
            userinfo_json={
                'id': 'real-victim-google-uid',
                'email': 'VICTIM@example.com',
                'verified_email': True,
                'given_name': 'Real',
                'family_name': 'Owner',
            }
        )
        mock_post.return_value = token_resp
        mock_get.return_value = userinfo_resp

        resp = self.client.post(
            self.url,
            {'code': 'victim-code', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(resp.data['is_new_user'])

        # Attacker's pre-existing token MUST be revoked and a fresh token issued
        self.assertNotEqual(resp.data['key'], attacker_token.key)
        self.assertFalse(Token.objects.filter(key=attacker_token.key).exists())

        # Attacker's password MUST be invalidated so attacker cannot log back in via password
        pre_registered.refresh_from_db()
        self.assertFalse(pre_registered.has_usable_password())
        self.assertFalse(pre_registered.check_password('AttackerKnownPassword123!'))

        login_attempt = self.client.post(
            '/api/auth/login/',
            {'email': 'victim@example.com', 'password': 'AttackerKnownPassword123!'},
        )
        self.assertEqual(login_attempt.status_code, status.HTTP_400_BAD_REQUEST)

    @patch('api.views_social.requests.get')
    @patch('api.views_social.requests.post')
    def test_rejects_inactive_user_on_both_linked_and_email_matched_accounts(self, mock_post, mock_get):
        inactive_linked = User.objects.create_user(
            username='banned1',
            email='banned1@example.com',
            password='StrongPassword123!',
            is_active=False,
        )
        SocialAccount.objects.create(
            user=inactive_linked,
            provider='google',
            uid='banned-google-uid-1',
        )

        token_resp, userinfo_resp = self._mock_google_responses(
            userinfo_json={
                'id': 'banned-google-uid-1',
                'email': 'banned1@example.com',
                'verified_email': True,
            }
        )
        mock_post.return_value = token_resp
        mock_get.return_value = userinfo_resp

        resp1 = self.client.post(
            self.url,
            {'code': 'code-banned-1', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(resp1.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Token.objects.filter(user=inactive_linked).exists())

        inactive_unlinked = User.objects.create_user(
            username='banned2',
            email='banned2@example.com',
            password='StrongPassword123!',
            is_active=False,
        )
        _, userinfo_resp2 = self._mock_google_responses(
            userinfo_json={
                'id': 'banned-google-uid-2',
                'email': 'BANNED2@example.com',
                'verified_email': True,
            }
        )
        mock_get.return_value = userinfo_resp2

        resp2 = self.client.post(
            self.url,
            {'code': 'code-banned-2', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(resp2.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Token.objects.filter(user=inactive_unlinked).exists())

    @patch('api.views_social.requests.post')
    def test_does_not_leak_raw_google_error_bodies_or_exceptions(self, mock_post):
        token_resp, _ = self._mock_google_responses(
            token_status=400,
            token_json={'error': 'invalid_grant', 'error_description': 'internal-google-detail'},
        )
        mock_post.return_value = token_resp

        bad_exchange = self.client.post(
            self.url,
            {'code': 'expired-code', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(bad_exchange.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn('internal-google-detail', str(bad_exchange.data))
        self.assertNotIn('raw-secret-google-error-body', str(bad_exchange.data))

        mock_post.side_effect = requests.RequestException('sensitive-proxy-url-details')
        net_err = self.client.post(
            self.url,
            {'code': 'net-fail', 'redirect_uri': self.valid_redirect_uri},
        )
        self.assertEqual(net_err.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertNotIn('sensitive-proxy-url-details', str(net_err.data))

    def test_validate_oauth_request_helper_rejects_invalid_inputs(self):
        with self.assertRaises(GoogleOAuthError):
            _validate_oauth_request({'code': '   ', 'redirect_uri': self.valid_redirect_uri})
        with self.assertRaises(GoogleOAuthError):
            _validate_oauth_request({'code': 'ok', 'redirect_uri': self.valid_redirect_uri, 'code_verifier': ''})

        code, uri, verifier = _validate_oauth_request({
            'code': ' auth-code ',
            'redirect_uri': f' {self.valid_redirect_uri} ',
            'code_verifier': ' pkce-verifier ',
        })
        self.assertEqual((code, uri, verifier), ('auth-code', self.valid_redirect_uri, 'pkce-verifier'))

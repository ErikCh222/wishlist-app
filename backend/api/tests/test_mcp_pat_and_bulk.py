import os
import uuid
from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from lists.models import List, ListCollaborator, ListItem
from users.models import PersonalAccessToken, User
from wishlist_project.settings import _build_allowed_hosts, _resolve_mcp_internal_secret

TEST_MCP_SECRET = 'test-mcp-internal-secret-value-123456'


def _create_pat(user, name='Test PAT', tier='read', expires_at=None, revoked_at=None):
    raw_token, prefix, token_hash = PersonalAccessToken.generate_token()
    pat = PersonalAccessToken.objects.create(
        user=user,
        name=name,
        prefix=prefix,
        token_hash=token_hash,
        tier=tier,
        expires_at=expires_at,
        revoked_at=revoked_at,
    )
    return raw_token, pat


@override_settings(MCP_INTERNAL_SECRET=TEST_MCP_SECRET)
class MCPSettingsAndConfigTests(APITestCase):
    def test_resolve_mcp_internal_secret_fail_closed_in_prod(self):
        with patch.dict(os.environ, {'MCP_INTERNAL_SECRET': ''}, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                _resolve_mcp_internal_secret(debug=False, is_testing=False)
            self.assertTrue(_resolve_mcp_internal_secret(debug=True, is_testing=False))
            self.assertTrue(_resolve_mcp_internal_secret(debug=False, is_testing=True))

        with patch.dict(os.environ, {'MCP_INTERNAL_SECRET': 'prod-secret'}, clear=False):
            self.assertEqual(
                _resolve_mcp_internal_secret(debug=False, is_testing=False),
                'prod-secret',
            )

    def test_backend_host_allowed(self):
        self.assertIn('backend', settings.ALLOWED_HOSTS)
        with patch.dict(os.environ, {'ALLOWED_HOSTS': 'localhost,127.0.0.1,testserver'}, clear=False):
            hosts = _build_allowed_hosts()
            self.assertEqual(hosts, ['localhost', '127.0.0.1', 'testserver', 'backend'])
        with patch.dict(os.environ, {'ALLOWED_HOSTS': 'api.efli.sk,backend'}, clear=False):
            hosts = _build_allowed_hosts()
            self.assertEqual(hosts.count('backend'), 1)


@override_settings(MCP_INTERNAL_SECRET=TEST_MCP_SECRET)
class PersonalAccessTokenCRUDTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            email='owner@example.com',
            password='StrongPassword123!',
            first_name='Owner',
            last_name='User',
        )
        self.other = User.objects.create_user(
            email='other@example.com',
            password='StrongPassword123!',
            first_name='Other',
            last_name='User',
        )
        self.token = Token.objects.create(user=self.user)
        self.other_token = Token.objects.create(user=self.other)
        self.api_keys_url = '/api/users/me/api-keys/'

    def tearDown(self):
        cache.clear()

    def _auth_web(self, token=None):
        tok = token or self.token
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {tok.key}')

    def test_create_list_and_revoke_pat_lifecycle(self):
        self._auth_web()

        # Default expiry is 90 days
        resp = self.client.post(
            self.api_keys_url,
            {'name': 'Claude Desktop', 'tier': 'write'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(resp.data['token'].startswith('efli_pat_'))
        self.assertEqual(resp.data['prefix'], resp.data['token'][:16])
        self.assertEqual(resp.data['tier'], 'write')
        self.assertIsNotNone(resp.data['expires_at'])
        self.assertNotIn('token_hash', resp.data)
        token_id = resp.data['id']

        # DB stores only SHA-256 hash
        pat = PersonalAccessToken.objects.get(id=token_id)
        self.assertEqual(pat.token_hash, PersonalAccessToken.hash_token(resp.data['token']))

        # Never-expiring token (expiry_days=null)
        resp_never = self.client.post(
            self.api_keys_url,
            {'name': 'Cursor', 'tier': 'read', 'expiry_days': None},
            format='json',
        )
        self.assertEqual(resp_never.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(resp_never.data['expires_at'])

        # List returns active tokens without plaintext token or hash
        list_resp = self.client.get(self.api_keys_url)
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 2)
        for entry in list_resp.data:
            self.assertNotIn('token', entry)
            self.assertNotIn('token_hash', entry)

        # Other user cannot revoke our token
        self._auth_web(self.other_token)
        other_del = self.client.delete(f'{self.api_keys_url}{token_id}/')
        self.assertEqual(other_del.status_code, status.HTTP_404_NOT_FOUND)

        # Owner revokes token
        self._auth_web(self.token)
        del_resp = self.client.delete(f'{self.api_keys_url}{token_id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_204_NO_CONTENT)
        pat.refresh_from_db()
        self.assertIsNotNone(pat.revoked_at)

        # Invalid UUID returns 404
        bad_del = self.client.delete(f'{self.api_keys_url}not-a-uuid/')
        self.assertEqual(bad_del.status_code, status.HTTP_404_NOT_FOUND)

        # List now has only 1 active token
        list_resp2 = self.client.get(self.api_keys_url)
        self.assertEqual(len(list_resp2.data), 1)

    def test_max_5_active_tokens_enforced(self):
        self._auth_web()
        created_ids = []
        for idx in range(5):
            resp = self.client.post(
                self.api_keys_url,
                {'name': f'Key {idx}', 'tier': 'read', 'expiry_days': 30},
                format='json',
            )
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
            created_ids.append(resp.data['id'])

        # 6th active token rejected
        sixth = self.client.post(
            self.api_keys_url,
            {'name': 'Key 6', 'tier': 'read', 'expiry_days': 30},
            format='json',
        )
        self.assertEqual(sixth.status_code, status.HTTP_400_BAD_REQUEST)

        # Revoking one allows creating another
        self.client.delete(f'{self.api_keys_url}{created_ids[0]}/')
        retry = self.client.post(
            self.api_keys_url,
            {'name': 'Key 6 Retry', 'tier': 'delete', 'expiry_days': 365},
            format='json',
        )
        self.assertEqual(retry.status_code, status.HTTP_201_CREATED)

    def test_validation_rejects_invalid_expiry_and_blank_name(self):
        self._auth_web()
        resp_exp = self.client.post(
            self.api_keys_url,
            {'name': 'Bad Expiry', 'tier': 'read', 'expiry_days': 14},
            format='json',
        )
        self.assertEqual(resp_exp.status_code, status.HTTP_400_BAD_REQUEST)

        resp_blank = self.client.post(
            self.api_keys_url,
            {'name': '   ', 'tier': 'read'},
            format='json',
        )
        self.assertEqual(resp_blank.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pat_auth_always_forbidden_on_pat_management_endpoints(self):
        raw_pat, pat = _create_pat(self.user, tier='delete')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {raw_pat}',
            HTTP_X_MCP_INTERNAL_SECRET=TEST_MCP_SECRET,
        )
        self.assertEqual(self.client.get(self.api_keys_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(self.api_keys_url, {'name': 'Escalated', 'tier': 'delete'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'{self.api_keys_url}{pat.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_delete_account_deletes_all_user_pats(self):
        raw_pat, _ = _create_pat(self.user, tier='read')
        self._auth_web()
        resp = self.client.post(
            '/api/users/delete_account/',
            {'password': 'StrongPassword123!'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(PersonalAccessToken.objects.filter(user=self.user).count(), 0)

        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {raw_pat}',
            HTTP_X_MCP_INTERNAL_SECRET=TEST_MCP_SECRET,
        )
        whoami = self.client.get('/api/mcp/whoami/')
        self.assertEqual(whoami.status_code, status.HTTP_401_UNAUTHORIZED)


@override_settings(MCP_INTERNAL_SECRET=TEST_MCP_SECRET)
class PATAuthenticationAndScopeTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            email='alice@example.com',
            password='StrongPassword123!',
            first_name='Alice',
            last_name='Smith',
        )
        self.other = User.objects.create_user(
            email='bob@example.com',
            password='StrongPassword123!',
            first_name='Bob',
            last_name='Jones',
        )
        self.web_token = Token.objects.create(user=self.user)
        self.wishlist = List.objects.create(title='Alice List', created_by=self.user, visibility='private')
        self.item = ListItem.objects.create(list=self.wishlist, content='Book', created_by=self.user)
        ListCollaborator.objects.create(list=self.wishlist, user=self.other, role='viewer')

    def tearDown(self):
        cache.clear()

    def _auth_pat(self, raw_token, secret=TEST_MCP_SECRET):
        creds = {'HTTP_AUTHORIZATION': f'Bearer {raw_token}'}
        if secret is not None:
            creds['HTTP_X_MCP_INTERNAL_SECRET'] = secret
        self.client.credentials(**creds)

    def test_whoami_requires_valid_pat_and_internal_secret(self):
        raw_pat, pat = _create_pat(
            self.user,
            name='Agent Key',
            tier='write',
            expires_at=timezone.now() + timedelta(days=30),
        )

        # Valid PAT + secret -> 200
        self._auth_pat(raw_pat, TEST_MCP_SECRET)
        resp = self.client.get('/api/mcp/whoami/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['user_id'], str(self.user.id))
        self.assertEqual(resp.data['email'], self.user.email)
        self.assertEqual(resp.data['token_id'], str(pat.id))
        self.assertEqual(resp.data['token_name'], 'Agent Key')
        self.assertEqual(resp.data['tier'], 'write')
        self.assertIsNotNone(resp.data['expires_at'])

        # Missing internal secret -> 401
        self._auth_pat(raw_pat, secret=None)
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/lists/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Wrong internal secret -> 401
        self._auth_pat(raw_pat, secret='wrong-secret')
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Empty configured secret fails closed -> 401
        with override_settings(MCP_INTERNAL_SECRET=''):
            self._auth_pat(raw_pat, secret='')
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Web DRF token rejected on whoami -> 401
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Token {self.web_token.key}',
            HTTP_X_MCP_INTERNAL_SECRET=TEST_MCP_SECRET,
        )
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_revoked_expired_and_inactive_user_pats_rejected(self):
        revoked_raw, _ = _create_pat(self.user, revoked_at=timezone.now())
        self._auth_pat(revoked_raw)
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

        expired_raw, _ = _create_pat(self.user, expires_at=timezone.now() - timedelta(seconds=5))
        self._auth_pat(expired_raw)
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

        inactive_user = User.objects.create_user(
            email='inactive@example.com',
            password='StrongPassword123!',
            is_active=False,
        )
        inactive_raw, _ = _create_pat(inactive_user)
        self._auth_pat(inactive_raw)
        self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_last_used_at_debounced_by_60_seconds(self):
        raw_pat, pat = _create_pat(self.user, tier='read')
        self.assertIsNone(pat.last_used_at)

        self._auth_pat(raw_pat)
        t0 = timezone.now()
        with patch('api.authentication.timezone.now', return_value=t0):
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)
        pat.refresh_from_db()
        self.assertEqual(pat.last_used_at, t0)

        # Within 60s -> not updated
        t1 = t0 + timedelta(seconds=30)
        with patch('api.authentication.timezone.now', return_value=t1):
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)
        pat.refresh_from_db()
        self.assertEqual(pat.last_used_at, t0)

        # After 60s -> updated
        t2 = t0 + timedelta(seconds=61)
        with patch('api.authentication.timezone.now', return_value=t2):
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)
        pat.refresh_from_db()
        self.assertEqual(pat.last_used_at, t2)

    def test_tier_enforcement_read_write_delete_and_forbidden_actions(self):
        read_raw, _ = _create_pat(self.user, name='R', tier='read')
        write_raw, _ = _create_pat(self.user, name='W', tier='write')
        delete_raw, _ = _create_pat(self.user, name='D', tier='delete')

        # READ tier
        self._auth_pat(read_raw)
        self.assertEqual(self.client.get('/api/lists/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/users/me/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/lists/', {'title': 'Nope'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(f'/api/items/{self.item.id}/', {'content': 'No'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post('/api/core/feedback/', {'message': 'Hi'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/lists/{self.wishlist.id}/bulk_add_items/',
                {'items': [{'content': 'X'}]},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # WRITE tier
        self._auth_pat(write_raw)
        create_resp = self.client.post('/api/lists/', {'title': 'MCP List'}, format='json')
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            self.client.patch(f'/api/items/{self.item.id}/', {'content': 'Updated'}, format='json').status_code,
            status.HTTP_200_OK,
        )
        # Write tier blocked from DELETE and delete-tier actions
        self.assertEqual(
            self.client.delete(f'/api/items/{self.item.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/lists/{self.wishlist.id}/remove_collaborator/',
                {'user_id': str(self.other.id)},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post('/api/items/bulk_delete/', {'ids': [self.item.id]}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # DELETE tier
        self._auth_pat(delete_raw)
        self.assertEqual(
            self.client.post(
                f'/api/lists/{self.wishlist.id}/remove_collaborator/',
                {'user_id': str(self.other.id)},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )
        # Excluded web-only endpoints remain forbidden even for delete-tier PAT
        self.assertEqual(
            self.client.post('/api/auth/logout/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(Token.objects.filter(key=self.web_token.key).exists())
        self.assertEqual(
            self.client.post(f'/api/lists/{self.wishlist.id}/rotate_share_token/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                '/api/users/change_password/',
                {'old_password': 'StrongPassword123!', 'new_password': 'NewStrongPassword123!'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                '/api/users/delete_account/',
                {'password': 'StrongPassword123!'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Delete tier can delete item
        self.assertEqual(
            self.client.delete(f'/api/items/{self.item.id}/').status_code,
            status.HTTP_204_NO_CONTENT,
        )

    def test_pat_throttling_keyed_by_pat_id_and_skips_web_tokens(self):
        pat1_raw, _ = _create_pat(self.user, name='PAT 1', tier='read')
        pat2_raw, _ = _create_pat(self.user, name='PAT 2', tier='read')

        with patch('api.throttling.MCPPatMinuteThrottle.get_rate', return_value='2/minute'):
            # PAT 1 hits 2/minute limit on 3rd request
            self._auth_pat(pat1_raw)
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)
            self.assertEqual(
                self.client.get('/api/mcp/whoami/').status_code,
                status.HTTP_429_TOO_MANY_REQUESTS,
            )

            # PAT 2 (same user, different pat.id) has its own bucket
            self._auth_pat(pat2_raw)
            self.assertEqual(self.client.get('/api/mcp/whoami/').status_code, status.HTTP_200_OK)

            # Web token is NOT affected by PAT throttle
            self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.web_token.key}')
            for _ in range(4):
                self.assertEqual(self.client.get('/api/users/me/').status_code, status.HTTP_200_OK)


@override_settings(MCP_INTERNAL_SECRET=TEST_MCP_SECRET)
class BulkItemEndpointsTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.owner = User.objects.create_user(
            email='bulk_owner@example.com',
            password='StrongPassword123!',
            first_name='Bulk',
            last_name='Owner',
        )
        self.editor = User.objects.create_user(
            email='bulk_editor@example.com',
            password='StrongPassword123!',
            first_name='Bulk',
            last_name='Editor',
        )
        self.viewer = User.objects.create_user(
            email='bulk_viewer@example.com',
            password='StrongPassword123!',
            first_name='Bulk',
            last_name='Viewer',
        )
        self.stranger = User.objects.create_user(
            email='bulk_stranger@example.com',
            password='StrongPassword123!',
            first_name='Bulk',
            last_name='Stranger',
        )

        self.list1 = List.objects.create(
            title='Surprise List',
            created_by=self.owner,
            visibility='private',
            item_taken_visibility=False,
        )
        self.list2 = List.objects.create(
            title='Second List',
            created_by=self.owner,
            visibility='private',
        )
        self.stranger_list = List.objects.create(
            title='Stranger List',
            created_by=self.stranger,
            visibility='private',
        )

        ListCollaborator.objects.create(list=self.list1, user=self.editor, role='editor')
        ListCollaborator.objects.create(list=self.list1, user=self.viewer, role='viewer')

        self.item1 = ListItem.objects.create(
            list=self.list1,
            content='Item 1',
            created_by=self.owner,
            taken_by=self.viewer,
            position=0,
        )
        self.item2 = ListItem.objects.create(
            list=self.list2,
            content='Item 2',
            created_by=self.owner,
            position=1,
        )
        self.stranger_item = ListItem.objects.create(
            list=self.stranger_list,
            content='Stranger Item',
            created_by=self.stranger,
        )

    def tearDown(self):
        cache.clear()

    def test_bulk_add_items_success_limits_permissions_and_rollback(self):
        self.client.force_authenticate(user=self.editor)
        url = f'/api/lists/{self.list1.id}/bulk_add_items/'

        resp = self.client.post(
            url,
            {
                'items': [
                    {'content': 'Coffee Grinder', 'link': 'https://example.com/grinder', 'position': 1},
                    {'content': 'Pour Over Kettle', 'is_completed': False, 'position': 2},
                ]
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(resp.data), 2)
        self.assertEqual(resp.data[0]['content'], 'Coffee Grinder')
        self.assertEqual(resp.data[0]['list'], self.list1.id)

        # Viewer cannot bulk add
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(
            self.client.post(url, {'items': [{'content': 'Forbidden'}]}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Empty and >200 rejected
        self.client.force_authenticate(user=self.owner)
        self.assertEqual(
            self.client.post(url, {'items': []}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        too_many = [{'content': f'Item {i}'} for i in range(201)]
        self.assertEqual(
            self.client.post(url, {'items': too_many}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Invalid URL in one item rolls back entire batch
        count_before = ListItem.objects.filter(list=self.list1).count()
        bad_batch = self.client.post(
            url,
            {
                'items': [
                    {'content': 'Valid Item'},
                    {'content': 'Bad Link', 'link': 'javascript:alert(1)'},
                ]
            },
            format='json',
        )
        self.assertEqual(bad_batch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(ListItem.objects.filter(list=self.list1).count(), count_before)

    def test_bulk_update_atomic_surprise_mode_and_idor_rollback(self):
        self.client.force_authenticate(user=self.owner)
        url = '/api/items/bulk_update/'

        # Multi-list atomic update preserves Surprise Mode for owner on list1
        resp = self.client.post(
            url,
            {
                'items': [
                    {'id': self.item1.id, 'content': 'Updated 1', 'position': 5},
                    {'id': self.item2.id, 'content': 'Updated 2', 'is_completed': True},
                ]
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 2)
        self.assertEqual(resp.data[0]['content'], 'Updated 1')
        # Surprise Mode: owner must NOT see that viewer reserved item1
        self.assertFalse(resp.data[0]['is_taken'])
        self.assertIsNone(resp.data[0]['taken_by'])
        self.assertTrue(resp.data[1]['is_completed'])

        # Duplicate IDs rejected
        dup_resp = self.client.post(
            url,
            {'items': [{'id': self.item1.id, 'content': 'A'}, {'id': self.item1.id, 'content': 'B'}]},
            format='json',
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Mixed-ownership IDOR rolls back everything (403)
        idor_resp = self.client.post(
            url,
            {
                'items': [
                    {'id': self.item1.id, 'content': 'Should Not Persist'},
                    {'id': self.stranger_item.id, 'content': 'Hijacked'},
                ]
            },
            format='json',
        )
        self.assertEqual(idor_resp.status_code, status.HTTP_403_FORBIDDEN)
        self.item1.refresh_from_db()
        self.stranger_item.refresh_from_db()
        self.assertEqual(self.item1.content, 'Updated 1')
        self.assertEqual(self.stranger_item.content, 'Stranger Item')

        # Validation error on 2nd item rolls back 1st item
        bad_val_resp = self.client.post(
            url,
            {
                'items': [
                    {'id': self.item1.id, 'content': 'Should Rollback'},
                    {'id': self.item2.id, 'link': 'ftp://invalid.example.com'},
                ]
            },
            format='json',
        )
        self.assertEqual(bad_val_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.item1.refresh_from_db()
        self.assertEqual(self.item1.content, 'Updated 1')

        # Non-existent ID returns 404
        missing_resp = self.client.post(
            url,
            {'items': [{'id': 999999, 'content': 'Ghost'}]},
            format='json',
        )
        self.assertEqual(missing_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_bulk_delete_atomic_and_idor_rollback(self):
        self.client.force_authenticate(user=self.owner)
        url = '/api/items/bulk_delete/'

        # Mixed-ownership IDOR -> 403 and 0 items deleted
        idor_resp = self.client.post(
            url,
            {'ids': [self.item1.id, self.stranger_item.id]},
            format='json',
        )
        self.assertEqual(idor_resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(ListItem.objects.filter(id=self.item1.id).exists())
        self.assertTrue(ListItem.objects.filter(id=self.stranger_item.id).exists())

        # Duplicate IDs -> 400
        self.assertEqual(
            self.client.post(url, {'ids': [self.item1.id, self.item1.id]}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # >200 IDs -> 400
        self.assertEqual(
            self.client.post(url, {'ids': list(range(1, 202))}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Non-existent ID -> 404 and nothing deleted
        self.assertEqual(
            self.client.post(url, {'ids': [self.item1.id, 999999]}, format='json').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertTrue(ListItem.objects.filter(id=self.item1.id).exists())

        # Valid atomic delete across 2 owned lists
        ok_resp = self.client.post(
            url,
            {'ids': [self.item1.id, self.item2.id]},
            format='json',
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(
            ok_resp.data,
            {'deleted_count': 2, 'deleted_ids': [self.item1.id, self.item2.id]},
        )
        self.assertFalse(ListItem.objects.filter(id__in=[self.item1.id, self.item2.id]).exists())

    def test_bulk_delete_accepts_item_ids_key_and_pat_delete_tier(self):
        raw_delete_pat, _ = _create_pat(self.owner, tier='delete')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {raw_delete_pat}',
            HTTP_X_MCP_INTERNAL_SECRET=TEST_MCP_SECRET,
        )
        resp = self.client.post(
            '/api/items/bulk_delete/',
            {'item_ids': [self.item1.id]},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data, {'deleted_count': 1, 'deleted_ids': [self.item1.id]})

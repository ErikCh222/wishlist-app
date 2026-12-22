"""
Social authentication views for Google OAuth 2.0.
"""

import logging

import requests
from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.conf import settings
from django.db import transaction
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from users.models import User

logger = logging.getLogger(__name__)

GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo'
CALLBACK_PATH = '/auth/google/callback'


def get_allowed_google_redirect_uris() -> set[str]:
    """Build strict allowlist of permitted Google OAuth redirect URIs."""
    origins = set()

    for origin in getattr(settings, 'CORS_ALLOWED_ORIGINS', []):
        if origin:
            origins.add(origin.rstrip('/'))

    frontend_url = getattr(settings, 'FRONTEND_URL', '')
    if frontend_url:
        origins.add(frontend_url.rstrip('/'))

    if getattr(settings, 'DEBUG', False):
        origins.update({
            'http://localhost:5173',
            'http://localhost:5174',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:5174',
        })

    allowed = set()
    for origin in origins:
        allowed.add(f'{origin}{CALLBACK_PATH}')
        allowed.add(f'{origin}{CALLBACK_PATH}/')
    return allowed


class GoogleLoginView(APIView):
    """
    Exchange a Google authorization code (with optional PKCE code_verifier) for
    a verified Google identity and return a DRF authentication token.
    """

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        code = request.data.get('code')
        redirect_uri = request.data.get('redirect_uri')
        code_verifier = request.data.get('code_verifier')

        if not code or not isinstance(code, str) or not code.strip():
            return Response(
                {
                    'detail': 'Authorization code is required.',
                    'error': 'Authorization code is required',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not redirect_uri or not isinstance(redirect_uri, str):
            return Response(
                {
                    'detail': 'Redirect URI is required.',
                    'error': 'Redirect URI is required',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        redirect_uri = redirect_uri.strip()
        if redirect_uri not in get_allowed_google_redirect_uris():
            return Response(
                {
                    'detail': 'Invalid redirect URI.',
                    'error': 'Invalid redirect URI',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if code_verifier is not None:
            if not isinstance(code_verifier, str) or not (1 <= len(code_verifier.strip()) <= 256):
                return Response(
                    {
                        'detail': 'Invalid PKCE code_verifier.',
                        'error': 'Invalid PKCE code_verifier',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            code_verifier = code_verifier.strip()

        google_app = (
            getattr(settings, 'SOCIALACCOUNT_PROVIDERS', {})
            .get('google', {})
            .get('APP', {})
        )
        google_client_id = google_app.get('client_id', '')
        google_client_secret = google_app.get('secret', '')

        if not google_client_id or not google_client_secret:
            logger.error('Google OAuth client credentials are not configured.')
            return Response(
                {
                    'detail': 'Google OAuth is not configured on the server.',
                    'error': 'Google OAuth not configured on server',
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        token_payload = {
            'client_id': google_client_id,
            'client_secret': google_client_secret,
            'code': code.strip(),
            'grant_type': 'authorization_code',
            'redirect_uri': redirect_uri,
        }
        if code_verifier:
            token_payload['code_verifier'] = code_verifier

        try:
            token_response = requests.post(
                GOOGLE_TOKEN_URL,
                data=token_payload,
                timeout=10,
            )
        except requests.RequestException:
            logger.warning('Network error communicating with Google token endpoint.')
            return Response(
                {
                    'detail': 'Unable to reach Google authentication service.',
                    'error': 'Unable to reach Google authentication service',
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if token_response.status_code != 200:
            logger.info(
                'Google token exchange rejected with HTTP %s.',
                token_response.status_code,
            )
            return Response(
                {
                    'detail': 'Failed to exchange Google authorization code.',
                    'error': 'Failed to exchange Google authorization code',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token_data = token_response.json()
        except ValueError:
            return Response(
                {
                    'detail': 'Invalid response from Google authentication service.',
                    'error': 'Invalid response from Google authentication service',
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        access_token = token_data.get('access_token')
        if not access_token or not isinstance(access_token, str):
            return Response(
                {
                    'detail': 'No access token received from Google.',
                    'error': 'No access token received from Google',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_info_response = requests.get(
                GOOGLE_USERINFO_URL,
                headers={'Authorization': f'Bearer {access_token}'},
                timeout=10,
            )
        except requests.RequestException:
            logger.warning('Network error communicating with Google userinfo endpoint.')
            return Response(
                {
                    'detail': 'Unable to retrieve user profile from Google.',
                    'error': 'Unable to retrieve user profile from Google',
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if user_info_response.status_code != 200:
            return Response(
                {
                    'detail': 'Failed to retrieve user profile from Google.',
                    'error': 'Failed to get user info from Google',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_info = user_info_response.json()
        except ValueError:
            return Response(
                {
                    'detail': 'Invalid profile payload from Google.',
                    'error': 'Invalid profile payload from Google',
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        email = str(user_info.get('email') or '').strip().lower()
        google_id = str(user_info.get('id') or user_info.get('sub') or '').strip()
        is_verified = (
            user_info.get('verified_email') is True
            or user_info.get('email_verified') is True
        )
        first_name = str(user_info.get('given_name') or '').strip()[:150]
        last_name = str(user_info.get('family_name') or '').strip()[:150]

        if not email or not google_id:
            return Response(
                {
                    'detail': 'Incomplete account profile returned by Google.',
                    'error': 'Incomplete account profile returned by Google',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not is_verified:
            return Response(
                {
                    'detail': 'Google email address must be verified.',
                    'error': 'Google email address must be verified',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        extra_data = {
            'id': google_id,
            'email': email,
            'verified_email': True,
            'given_name': first_name,
            'family_name': last_name,
        }

        try:
            with transaction.atomic():
                social_account = (
                    SocialAccount.objects.select_related('user')
                    .filter(provider='google', uid=google_id)
                    .first()
                )

                if social_account is not None:
                    user = social_account.user
                    if not user.is_active:
                        return Response(
                            {
                                'detail': 'This account has been deactivated.',
                                'error': 'This account has been deactivated',
                            },
                            status=status.HTTP_403_FORBIDDEN,
                        )
                    is_new_user = False
                else:
                    user = (
                        User.objects.select_for_update()
                        .filter(email__iexact=email)
                        .first()
                    )
                    if user is not None:
                        if not user.is_active:
                            return Response(
                                {
                                    'detail': 'This account has been deactivated.',
                                    'error': 'This account has been deactivated',
                                },
                                status=status.HTTP_403_FORBIDDEN,
                            )

                        if SocialAccount.objects.filter(user=user, provider='google').exclude(uid=google_id).exists():
                            return Response(
                                {
                                    'detail': 'Account is already linked to a different Google identity.',
                                    'error': 'Account is already linked to a different Google identity',
                                },
                                status=status.HTTP_409_CONFLICT,
                            )

                        has_verified_local_email = EmailAddress.objects.filter(
                            user=user,
                            email__iexact=email,
                            verified=True,
                        ).exists()

                        # Prevent pre-hijacking: if an unverified local password account
                        # claimed this email before the real Gmail owner signed in with Google,
                        # wipe the password and revoke any pre-existing DRF tokens.
                        if not has_verified_local_email:
                            user.set_unusable_password()
                            update_fields = ['password']
                            if first_name and not user.first_name:
                                user.first_name = first_name
                                update_fields.append('first_name')
                            if last_name and not user.last_name:
                                user.last_name = last_name
                                update_fields.append('last_name')
                            user.save(update_fields=update_fields)
                            Token.objects.filter(user=user).delete()

                        SocialAccount.objects.create(
                            user=user,
                            provider='google',
                            uid=google_id,
                            extra_data=extra_data,
                        )
                        self._mark_email_verified(user, user.email)
                        is_new_user = False
                    else:
                        user = User(
                            email=email,
                            first_name=first_name,
                            last_name=last_name,
                            username=None,
                        )
                        user.set_unusable_password()
                        user.save()

                        SocialAccount.objects.create(
                            user=user,
                            provider='google',
                            uid=google_id,
                            extra_data=extra_data,
                        )
                        self._mark_email_verified(user, email)
                        is_new_user = True

                token, _ = Token.objects.get_or_create(user=user)
        except Exception:
            logger.exception('Unexpected error completing Google OAuth login.')
            return Response(
                {
                    'detail': 'Authentication failed due to an internal error.',
                    'error': 'Authentication failed',
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response({
            'key': token.key,
            'user': {
                'id': str(user.id),
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
            },
            'is_new_user': is_new_user,
        })

    @staticmethod
    def _mark_email_verified(user: User, email: str) -> None:
        email_obj = EmailAddress.objects.filter(user=user, email__iexact=email).first()
        if email_obj is not None:
            if not email_obj.verified or not email_obj.primary:
                email_obj.verified = True
                email_obj.primary = True
                email_obj.save(update_fields=['verified', 'primary'])
        else:
            EmailAddress.objects.create(
                user=user,
                email=email,
                verified=True,
                primary=True,
            )

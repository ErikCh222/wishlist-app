"""
Social authentication views and helpers for Google OAuth 2.0.
"""

import logging
from dataclasses import dataclass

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


class GoogleOAuthError(Exception):
    """Controlled OAuth validation or upstream error mapped to an HTTP response."""

    def __init__(self, detail: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code

    def to_response(self) -> Response:
        return Response(
            {'detail': self.detail, 'error': self.detail},
            status=self.status_code,
        )


@dataclass(frozen=True)
class GoogleUserProfile:
    """Normalized, email-verified user profile returned by Google."""

    google_id: str
    email: str
    first_name: str
    last_name: str

    def to_extra_data(self) -> dict:
        return {
            'id': self.google_id,
            'email': self.email,
            'verified_email': True,
            'given_name': self.first_name,
            'family_name': self.last_name,
        }


def get_allowed_google_redirect_uris() -> set[str]:
    """Build strict allowlist of permitted Google OAuth redirect URIs."""
    origins = {
        origin.rstrip('/')
        for origin in getattr(settings, 'CORS_ALLOWED_ORIGINS', [])
        if origin
    }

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


def _validate_oauth_request(data) -> tuple[str, str, str | None]:
    """Validate incoming OAuth authorization code, redirect_uri, and optional PKCE verifier."""
    code = data.get('code')
    if not isinstance(code, str) or not code.strip():
        raise GoogleOAuthError('Authorization code is required.')

    redirect_uri = data.get('redirect_uri')
    if not isinstance(redirect_uri, str) or not redirect_uri.strip():
        raise GoogleOAuthError('Redirect URI is required.')

    redirect_uri = redirect_uri.strip()
    if redirect_uri not in get_allowed_google_redirect_uris():
        raise GoogleOAuthError('Invalid redirect URI.')

    code_verifier = data.get('code_verifier')
    if code_verifier is not None:
        if not isinstance(code_verifier, str) or not (1 <= len(code_verifier.strip()) <= 256):
            raise GoogleOAuthError('Invalid PKCE code_verifier.')
        code_verifier = code_verifier.strip()

    return code.strip(), redirect_uri, code_verifier


def _get_google_client_credentials() -> tuple[str, str]:
    """Load configured Google OAuth client credentials from settings."""
    google_app = (
        getattr(settings, 'SOCIALACCOUNT_PROVIDERS', {})
        .get('google', {})
        .get('APP', {})
    )
    client_id = google_app.get('client_id', '')
    client_secret = google_app.get('secret', '')
    if not client_id or not client_secret:
        logger.error('Google OAuth client credentials are not configured.')
        raise GoogleOAuthError(
            'Google OAuth is not configured on the server.',
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return client_id, client_secret


def _exchange_code_for_access_token(
    code: str,
    redirect_uri: str,
    code_verifier: str | None = None,
) -> str:
    """Exchange a Google authorization code for an OAuth access token."""
    client_id, client_secret = _get_google_client_credentials()
    payload = {
        'client_id': client_id,
        'client_secret': client_secret,
        'code': code,
        'grant_type': 'authorization_code',
        'redirect_uri': redirect_uri,
    }
    if code_verifier:
        payload['code_verifier'] = code_verifier

    try:
        response = requests.post(GOOGLE_TOKEN_URL, data=payload, timeout=10)
    except requests.RequestException as exc:
        logger.warning('Network error communicating with Google token endpoint.')
        raise GoogleOAuthError(
            'Unable to reach Google authentication service.',
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    if response.status_code != 200:
        logger.info('Google token exchange rejected with HTTP %s.', response.status_code)
        raise GoogleOAuthError('Failed to exchange Google authorization code.')

    try:
        token_data = response.json()
    except ValueError as exc:
        raise GoogleOAuthError(
            'Invalid response from Google authentication service.',
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    access_token = token_data.get('access_token')
    if not isinstance(access_token, str) or not access_token:
        raise GoogleOAuthError('No access token received from Google.')
    return access_token


def _fetch_verified_google_profile(access_token: str) -> GoogleUserProfile:
    """Fetch and validate a verified Google user profile using an access token."""
    try:
        response = requests.get(
            GOOGLE_USERINFO_URL,
            headers={'Authorization': f'Bearer {access_token}'},
            timeout=10,
        )
    except requests.RequestException as exc:
        logger.warning('Network error communicating with Google userinfo endpoint.')
        raise GoogleOAuthError(
            'Unable to retrieve user profile from Google.',
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    if response.status_code != 200:
        raise GoogleOAuthError('Failed to retrieve user profile from Google.')

    try:
        payload = response.json()
    except ValueError as exc:
        raise GoogleOAuthError(
            'Invalid profile payload from Google.',
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    email = str(payload.get('email') or '').strip().lower()
    google_id = str(payload.get('id') or payload.get('sub') or '').strip()
    is_verified = (
        payload.get('verified_email') is True
        or payload.get('email_verified') is True
    )

    if not email or not google_id:
        raise GoogleOAuthError('Incomplete account profile returned by Google.')
    if not is_verified:
        raise GoogleOAuthError('Google email address must be verified.')

    return GoogleUserProfile(
        google_id=google_id,
        email=email,
        first_name=str(payload.get('given_name') or '').strip()[:150],
        last_name=str(payload.get('family_name') or '').strip()[:150],
    )


def _ensure_active_user(user: User) -> None:
    if not user.is_active:
        raise GoogleOAuthError(
            'This account has been deactivated.',
            status.HTTP_403_FORBIDDEN,
        )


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


def _link_existing_local_user(user: User, profile: GoogleUserProfile) -> None:
    """Safely link Google identity to an existing active account, preventing pre-hijacking."""
    _ensure_active_user(user)

    has_conflicting_google_link = (
        SocialAccount.objects.filter(user=user, provider='google')
        .exclude(uid=profile.google_id)
        .exists()
    )
    if has_conflicting_google_link:
        raise GoogleOAuthError(
            'Account is already linked to a different Google identity.',
            status.HTTP_409_CONFLICT,
        )

    has_verified_local_email = EmailAddress.objects.filter(
        user=user,
        email__iexact=profile.email,
        verified=True,
    ).exists()

    if not has_verified_local_email:
        user.set_unusable_password()
        update_fields = ['password']
        if profile.first_name and not user.first_name:
            user.first_name = profile.first_name
            update_fields.append('first_name')
        if profile.last_name and not user.last_name:
            user.last_name = profile.last_name
            update_fields.append('last_name')
        user.save(update_fields=update_fields)
        Token.objects.filter(user=user).delete()

    SocialAccount.objects.create(
        user=user,
        provider='google',
        uid=profile.google_id,
        extra_data=profile.to_extra_data(),
    )
    _mark_email_verified(user, user.email)


def _create_google_user(profile: GoogleUserProfile) -> User:
    """Create a new passwordless user linked to the verified Google profile."""
    user = User(
        email=profile.email,
        first_name=profile.first_name,
        last_name=profile.last_name,
        username=None,
    )
    user.set_unusable_password()
    user.save()

    SocialAccount.objects.create(
        user=user,
        provider='google',
        uid=profile.google_id,
        extra_data=profile.to_extra_data(),
    )
    _mark_email_verified(user, profile.email)
    return user


def _resolve_or_link_google_user(profile: GoogleUserProfile) -> tuple[User, Token, bool]:
    """Atomically resolve or create the user and issue a DRF token."""
    with transaction.atomic():
        social_account = (
            SocialAccount.objects.select_related('user')
            .filter(provider='google', uid=profile.google_id)
            .first()
        )
        if social_account is not None:
            user = social_account.user
            _ensure_active_user(user)
            is_new_user = False
        else:
            user = (
                User.objects.select_for_update()
                .filter(email__iexact=profile.email)
                .first()
            )
            if user is not None:
                _link_existing_local_user(user, profile)
                is_new_user = False
            else:
                user = _create_google_user(profile)
                is_new_user = True

        token, _ = Token.objects.get_or_create(user=user)
    return user, token, is_new_user


class GoogleLoginView(APIView):
    """Exchange a Google authorization code (with optional PKCE) for a DRF auth token."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        try:
            code, redirect_uri, code_verifier = _validate_oauth_request(request.data)
            access_token = _exchange_code_for_access_token(code, redirect_uri, code_verifier)
            profile = _fetch_verified_google_profile(access_token)
            user, token, is_new_user = _resolve_or_link_google_user(profile)
        except GoogleOAuthError as exc:
            return exc.to_response()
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

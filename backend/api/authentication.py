import hmac
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework import permissions
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from users.models import PersonalAccessToken

LAST_USED_DEBOUNCE_SECONDS = 60


def pat_tier(tier: str):
    """Mark a view or ViewSet action with the minimum PAT tier required to call it."""
    def decorator(func):
        func.required_pat_tier = tier
        return func
    return decorator


def forbid_pat_auth(func):
    """Mark a view or ViewSet action as strictly off-limits for PAT authentication."""
    func.forbid_pat_auth = True
    return func


class PersonalAccessTokenAuthentication(BaseAuthentication):
    """
    Authenticate requests carrying 'Authorization: Bearer efli_pat_*'.

    PATs are only accepted when routed through the internal MCP gateway, which
    proves its identity via the X-MCP-Internal-Secret header.
    """

    keyword = 'Bearer'

    def authenticate(self, request):
        auth = get_authorization_header(request).split()
        if not auth or auth[0].lower() != b'bearer':
            return None

        if len(auth) < 2:
            return None

        try:
            raw_token = auth[1].decode('utf-8')
        except UnicodeDecodeError:
            return None

        if not raw_token.startswith(PersonalAccessToken.TOKEN_PREFIX):
            return None

        if len(auth) != 2:
            raise AuthenticationFailed('Invalid personal access token header.')

        expected_secret = getattr(settings, 'MCP_INTERNAL_SECRET', '') or ''
        provided_secret = request.headers.get('X-MCP-Internal-Secret', '')
        if (
            not expected_secret
            or not provided_secret
            or not hmac.compare_digest(provided_secret, expected_secret)
        ):
            raise AuthenticationFailed('Personal access tokens are only accepted via /mcp.')

        token_hash = PersonalAccessToken.hash_token(raw_token)
        pat = (
            PersonalAccessToken.objects.select_related('user')
            .filter(token_hash=token_hash)
            .first()
        )
        if pat is None:
            raise AuthenticationFailed('Invalid personal access token.')

        if pat.revoked_at is not None:
            raise AuthenticationFailed('Personal access token has been revoked.')

        now = timezone.now()
        if pat.expires_at is not None and pat.expires_at <= now:
            raise AuthenticationFailed('Personal access token has expired.')

        if not pat.user.is_active:
            raise AuthenticationFailed('User account is inactive.')

        if (
            pat.last_used_at is None
            or (now - pat.last_used_at) >= timedelta(seconds=LAST_USED_DEBOUNCE_SECONDS)
        ):
            PersonalAccessToken.objects.filter(pk=pat.pk).update(last_used_at=now)
            pat.last_used_at = now

        return (pat.user, pat)

    def authenticate_header(self, request):
        return self.keyword


class PersonalAccessTokenScopePermission(permissions.BasePermission):
    """
    Enforce PAT scope tiers and block PATs from forbidden views (such as PAT management).
    Passes unconditionally for non-PAT authentication (web Token, Session, Anonymous).
    """

    message = 'Your personal access token does not have permission for this action.'

    def has_permission(self, request, view):
        pat = getattr(request, 'auth', None)
        if not isinstance(pat, PersonalAccessToken):
            return True

        action_name = getattr(view, 'action', None)
        action_fn = getattr(view, action_name, None) if action_name else None

        if (
            getattr(action_fn, 'forbid_pat_auth', False)
            or getattr(view, 'forbid_pat_auth', False)
            or action_name in ('api_keys', 'api_key_detail')
        ):
            self.message = 'This endpoint is not accessible using a personal access token.'
            return False

        required_tier = (
            getattr(action_fn, 'required_pat_tier', None)
            or getattr(view, 'required_pat_tier', None)
        )
        if required_tier is None:
            if request.method in permissions.SAFE_METHODS:
                required_tier = PersonalAccessToken.TIER_READ
            elif request.method == 'DELETE':
                required_tier = PersonalAccessToken.TIER_DELETE
            else:
                required_tier = PersonalAccessToken.TIER_WRITE

        token_rank = PersonalAccessToken.TIER_RANK.get(pat.tier, 0)
        required_rank = PersonalAccessToken.TIER_RANK.get(required_tier, 999)
        if token_rank < required_rank:
            self.message = (
                f"This action requires a '{required_tier}' tier personal access token."
            )
            return False

        return True

from rest_framework.throttling import SimpleRateThrottle

from users.models import PersonalAccessToken


class _BaseMCPPatThrottle(SimpleRateThrottle):
    """Rate throttle active only for PersonalAccessToken-authenticated requests, keyed by pat.id."""

    def get_cache_key(self, request, view):
        pat = getattr(request, 'auth', None)
        if not isinstance(pat, PersonalAccessToken):
            return None
        return self.cache_format % {
            'scope': self.scope,
            'ident': str(pat.id),
        }


class MCPPatMinuteThrottle(_BaseMCPPatThrottle):
    scope = 'mcp_pat_minute'


class MCPPatHourThrottle(_BaseMCPPatThrottle):
    scope = 'mcp_pat_hour'

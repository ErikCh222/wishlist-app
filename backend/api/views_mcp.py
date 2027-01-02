from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.authentication import (
    PersonalAccessTokenAuthentication,
    PersonalAccessTokenScopePermission,
)
from users.models import PersonalAccessToken


class MCPWhoAmIView(APIView):
    """Introspection endpoint for the internal MCP gateway to validate a PAT."""

    authentication_classes = [PersonalAccessTokenAuthentication]
    permission_classes = [permissions.IsAuthenticated, PersonalAccessTokenScopePermission]

    def get(self, request):
        pat = getattr(request, 'auth', None)
        if not isinstance(pat, PersonalAccessToken):
            return Response(
                {'detail': 'Personal access token authentication required.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        return Response({
            'user_id': str(request.user.id),
            'email': request.user.email,
            'token_id': str(pat.id),
            'token_name': pat.name,
            'tier': pat.tier,
            'expires_at': pat.expires_at.isoformat() if pat.expires_at else None,
        })

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.authentication import PersonalAccessTokenScopePermission
from .models import Feedback
from .serializers import FeedbackSerializer


class HealthCheckView(APIView):
    """Lightweight healthcheck endpoint for container probes."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = []

    def get(self, request):
        return Response({'status': 'ok'}, status=status.HTTP_200_OK)


class FeedbackCreateView(generics.CreateAPIView):
    queryset = Feedback.objects.all()
    serializer_class = FeedbackSerializer
    permission_classes = [permissions.IsAuthenticated, PersonalAccessTokenScopePermission]

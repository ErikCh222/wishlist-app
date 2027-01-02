from django.urls import include, path
from rest_framework.routers import DefaultRouter

from api.views_lists import ListItemViewSet, ListViewSet
from api.views_mcp import MCPWhoAmIView
from api.views_social import GoogleLoginView
from api.views_users import UserViewSet
from core.views import HealthCheckView

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='user')
router.register(r'lists', ListViewSet, basename='list')
router.register(r'items', ListItemViewSet, basename='listitem')

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('mcp/whoami/', MCPWhoAmIView.as_view(), name='mcp-whoami'),
    path('', include(router.urls)),
    path('core/', include('core.urls')),
    path('auth/google/', GoogleLoginView.as_view(), name='google_login'),
]

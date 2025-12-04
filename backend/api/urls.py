from django.urls import path, include
from rest_framework.routers import DefaultRouter
from api.views_users import UserViewSet
from api.views_lists import ListViewSet, ListItemViewSet

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='user')
router.register(r'lists', ListViewSet, basename='list')
router.register(r'items', ListItemViewSet, basename='listitem')

urlpatterns = [
    path('', include(router.urls)),
    path('core/', include('core.urls')),
]

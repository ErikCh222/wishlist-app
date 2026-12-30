"""
URL configuration for wishlist_project.
"""

from dj_rest_auth.registration.views import RegisterView
from dj_rest_auth.views import LoginView, LogoutView
from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path

urlpatterns = [
    path('admin/', admin.site.urls),
    re_path(r'^api/auth/login/?$', LoginView.as_view(throttle_scope='auth'), name='rest_login'),
    re_path(r'^api/auth/logout/?$', LogoutView.as_view(), name='rest_logout'),
    re_path(
        r'^api/auth/registration/?$',
        RegisterView.as_view(throttle_scope='auth'),
        name='rest_register',
    ),
    path('api/', include('api.urls')),
]

if settings.DEBUG:
    urlpatterns.append(path('api-auth/', include('rest_framework.urls')))

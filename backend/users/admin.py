from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Follow, PersonalAccessToken, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Custom User admin configured for email-based authentication."""

    list_display = (
        'email',
        'first_name',
        'last_name',
        'is_staff',
        'is_active',
        'profile_visibility',
        'created_at',
    )
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'profile_visibility')
    search_fields = ('email', 'first_name', 'last_name')
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'last_login', 'date_joined')

    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        (
            'Personal Information',
            {'fields': ('first_name', 'last_name', 'date_of_birth', 'profile_visibility')},
        ),
        (
            'Permissions',
            {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')},
        ),
        ('Important Dates', {'fields': ('last_login', 'date_joined', 'created_at')}),
    )

    add_fieldsets = (
        (
            None,
            {
                'classes': ('wide',),
                'fields': (
                    'email',
                    'first_name',
                    'last_name',
                    'password1',
                    'password2',
                    'is_staff',
                    'is_active',
                ),
            },
        ),
    )


@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    """Admin for Follow relationships."""

    list_display = ('following_user', 'followed_user', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('following_user__email', 'followed_user__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at',)
    raw_id_fields = ('following_user', 'followed_user')


@admin.register(PersonalAccessToken)
class PersonalAccessTokenAdmin(admin.ModelAdmin):
    """Admin for PersonalAccessToken (never exposes plaintext secrets)."""

    list_display = ('name', 'user', 'prefix', 'tier', 'expires_at', 'last_used_at', 'revoked_at', 'created_at')
    list_filter = ('tier', 'revoked_at', 'created_at')
    search_fields = ('name', 'prefix', 'user__email')
    readonly_fields = ('id', 'prefix', 'token_hash', 'last_used_at', 'created_at')
    raw_id_fields = ('user',)

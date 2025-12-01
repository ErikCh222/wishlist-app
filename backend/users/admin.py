from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Follow


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Custom User admin with additional fields."""
    list_display = ('email', 'username', 'first_name', 'last_name', 'is_staff', 'date_of_birth', 'profile_visibility')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'profile_visibility')
    search_fields = ('email', 'username', 'first_name', 'last_name')
    ordering = ('-created_at',)
    
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Profile Information', {
            'fields': ('date_of_birth', 'profile_visibility', 'created_at')
        }),
    )
    readonly_fields = ('created_at',)


@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    """Admin for Follow relationships."""
    list_display = ('following_user', 'followed_user', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('following_user__email', 'followed_user__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at',)

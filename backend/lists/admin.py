from django.contrib import admin

from .models import List, ListCollaborator, ListItem


@admin.register(List)
class ListAdmin(admin.ModelAdmin):
    """Admin for List model."""

    list_display = ('title', 'created_by', 'visibility', 'item_taken_visibility', 'created_at')
    list_filter = ('visibility', 'item_taken_visibility', 'created_at')
    search_fields = ('title', 'description', 'created_by__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at', 'share_token')
    raw_id_fields = ('created_by',)


@admin.register(ListItem)
class ListItemAdmin(admin.ModelAdmin):
    """Admin for ListItem model."""

    list_display = (
        'list',
        'content_preview',
        'is_completed',
        'position',
        'created_by',
        'taken_by',
    )
    list_filter = ('is_completed', 'created_at')
    search_fields = ('content', 'list__title', 'created_by__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at', 'last_modified')
    raw_id_fields = ('list', 'created_by', 'taken_by')

    @admin.display(description='Content')
    def content_preview(self, obj):
        return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content


@admin.register(ListCollaborator)
class ListCollaboratorAdmin(admin.ModelAdmin):
    """Admin for ListCollaborator model."""

    list_display = ('list', 'user', 'role', 'added_at')
    list_filter = ('role', 'added_at')
    search_fields = ('list__title', 'user__email')
    date_hierarchy = 'added_at'
    readonly_fields = ('added_at',)
    raw_id_fields = ('list', 'user')

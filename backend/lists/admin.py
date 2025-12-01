from django.contrib import admin
from .models import List, ListItem, ListCollaborator, ArchivedList, ArchivedListItem


@admin.register(List)
class ListAdmin(admin.ModelAdmin):
    """Admin for List model."""
    list_display = ('title', 'created_by', 'visibility', 'item_taken_visibility', 'created_at')
    list_filter = ('visibility', 'item_taken_visibility', 'created_at')
    search_fields = ('title', 'description', 'created_by__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at',)
    raw_id_fields = ('created_by',)


@admin.register(ListItem)
class ListItemAdmin(admin.ModelAdmin):
    """Admin for ListItem model."""
    list_display = ('list', 'content_preview', 'is_completed', 'position', 'created_by', 'taken_by')
    list_filter = ('is_completed', 'created_at')
    search_fields = ('content', 'list__title', 'created_by__email')
    date_hierarchy = 'created_at'
    readonly_fields = ('created_at', 'last_modified')
    raw_id_fields = ('list', 'created_by', 'taken_by')
    
    def content_preview(self, obj):
        return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content
    content_preview.short_description = 'Content'


@admin.register(ListCollaborator)
class ListCollaboratorAdmin(admin.ModelAdmin):
    """Admin for ListCollaborator model."""
    list_display = ('list', 'user', 'role', 'added_at')
    list_filter = ('role', 'added_at')
    search_fields = ('list__title', 'user__email')
    date_hierarchy = 'added_at'
    readonly_fields = ('added_at',)
    raw_id_fields = ('list', 'user')


@admin.register(ArchivedList)
class ArchivedListAdmin(admin.ModelAdmin):
    """Admin for ArchivedList model."""
    list_display = ('title', 'original_list_id', 'created_by', 'deleted_by', 'deleted_at')
    list_filter = ('deleted_at',)
    search_fields = ('title', 'description')
    date_hierarchy = 'deleted_at'
    readonly_fields = ('deleted_at',)
    raw_id_fields = ('created_by', 'deleted_by')


@admin.register(ArchivedListItem)
class ArchivedListItemAdmin(admin.ModelAdmin):
    """Admin for ArchivedListItem model."""
    list_display = ('content_preview', 'list', 'original_item_id', 'is_completed', 'deleted_at')
    list_filter = ('is_completed', 'deleted_at')
    search_fields = ('content',)
    date_hierarchy = 'deleted_at'
    readonly_fields = ('deleted_at',)
    raw_id_fields = ('list', 'created_by', 'taken_by')
    
    def content_preview(self, obj):
        return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content
    content_preview.short_description = 'Content'

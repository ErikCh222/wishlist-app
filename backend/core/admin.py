from django.contrib import admin

from .models import Feedback


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    """Admin configuration for user feedback submissions."""

    list_display = ('feedback_type', 'user', 'message_preview', 'created_at')
    list_filter = ('feedback_type', 'created_at')
    search_fields = ('message', 'user__email')
    readonly_fields = ('created_at',)
    raw_id_fields = ('user',)

    @admin.display(description='Message')
    def message_preview(self, obj):
        return obj.message[:60] + '...' if len(obj.message) > 60 else obj.message

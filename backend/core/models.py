from django.db import models

from django.conf import settings

class Feedback(models.Model):
    FEEDBACK_TYPES = [
        ('bug', 'Bug Report'),
        ('feature', 'Feature Request'),
        ('general', 'General Feedback'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='feedbacks'
    )
    message = models.TextField()
    feedback_type = models.CharField(max_length=20, choices=FEEDBACK_TYPES, default='general')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.get_feedback_type_display()} - {self.user or 'Anonymous'} - {self.created_at.strftime('%Y-%m-%d')}"

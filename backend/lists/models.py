from django.conf import settings
from django.db import models


class List(models.Model):
    """Represents a wishlist created by a user."""

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_lists',
    )
    visibility = models.CharField(
        max_length=20,
        choices=[
            ('public', 'Public'),
            ('friends', 'Friends Only'),
            ('private', 'Private'),
        ],
        default='private',
    )
    item_taken_visibility = models.BooleanField(
        default=True,
        help_text='Whether to show who took items',
    )
    share_token = models.UUIDField(
        null=True,
        blank=True,
        unique=True,
        editable=False,
        help_text='Unique token for sharing via link',
    )
    share_link_enabled = models.BooleanField(
        default=False,
        help_text='Whether sharing via link is enabled',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'lists'
        verbose_name = 'List'
        verbose_name_plural = 'Lists'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['created_at']),
            models.Index(fields=['visibility']),
        ]

    def __str__(self):
        return self.title


class ListItem(models.Model):
    """Represents an item within a wishlist."""

    list = models.ForeignKey(
        List,
        on_delete=models.CASCADE,
        related_name='items',
    )
    content = models.TextField()
    link = models.URLField(
        max_length=2000,
        blank=True,
        null=True,
        help_text='URL link for the item (e.g., product page, image)',
    )
    is_completed = models.BooleanField(default=False)
    position = models.IntegerField(
        default=0,
        help_text='Order position in the list',
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_items',
    )
    taken_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='taken_items',
        help_text='User who claimed/took this item',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    last_modified = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'list_items'
        verbose_name = 'List Item'
        verbose_name_plural = 'List Items'
        ordering = ['position', 'created_at']
        indexes = [
            models.Index(fields=['list', 'position', 'created_at']),
        ]

    def __str__(self):
        return f'{self.list.title} - {self.content[:50]}'


class ListCollaborator(models.Model):
    """Junction model defining user roles on collaborative wishlists."""

    ROLE_CHOICES = [
        ('owner', 'Owner'),
        ('editor', 'Editor'),
        ('viewer', 'Viewer'),
    ]

    list = models.ForeignKey(
        List,
        on_delete=models.CASCADE,
        related_name='collaborators',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='collaborated_lists',
    )
    role = models.CharField(
        max_length=50,
        choices=ROLE_CHOICES,
        default='viewer',
    )
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'list_collaborators'
        verbose_name = 'List Collaborator'
        verbose_name_plural = 'List Collaborators'
        constraints = [
            models.UniqueConstraint(
                fields=['list', 'user'],
                name='unique_list_collaborator',
            ),
        ]

    def __str__(self):
        return f'{self.user} - {self.role} on {self.list.title}'

from django.db import models
from django.conf import settings


class List(models.Model):
    """
    Represents a wishlist created by a user.
    """
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_lists'
    )
    visibility = models.CharField(
        max_length=20,
        choices=[
            ('public', 'Public'),
            ('friends', 'Friends Only'),
            ('private', 'Private'),
        ],
        default='private'
    )
    item_taken_visibility = models.BooleanField(
        default=True,
        help_text='Whether to show who took items'
    )
    share_token = models.UUIDField(
        null=True,
        blank=True,
        unique=True,
        editable=False,
        help_text='Unique token for sharing via link'
    )
    share_link_enabled = models.BooleanField(
        default=False,
        help_text='Whether sharing via link is enabled'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'lists'
        verbose_name = 'List'
        verbose_name_plural = 'Lists'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['created_by']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        return self.title


class ListItem(models.Model):
    """
    Represents an item within a wishlist.
    """
    list = models.ForeignKey(
        List,
        on_delete=models.CASCADE,
        related_name='items'
    )
    content = models.TextField()
    link = models.URLField(
        max_length=2000,
        blank=True,
        null=True,
        help_text='URL link for the item (e.g., product page, image)'
    )
    is_completed = models.BooleanField(default=False)
    position = models.IntegerField(
        default=0,
        help_text='Order position in the list'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_items'
    )
    taken_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='taken_items',
        help_text='User who claimed/took this item'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    last_modified = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'list_items'
        verbose_name = 'List Item'
        verbose_name_plural = 'List Items'
        ordering = ['position', 'created_at']
        indexes = [
            models.Index(fields=['list']),
            models.Index(fields=['created_by']),
            models.Index(fields=['taken_by']),
        ]
    
    def __str__(self):
        return f"{self.list.title} - {self.content[:50]}"


class ListCollaborator(models.Model):
    """
    Junction table for many-to-many relationship between users and lists.
    Defines user roles for collaborative lists.
    """
    ROLE_CHOICES = [
        ('owner', 'Owner'),
        ('editor', 'Editor'),
        ('viewer', 'Viewer'),
    ]
    
    list = models.ForeignKey(
        List,
        on_delete=models.CASCADE,
        related_name='collaborators'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='collaborated_lists'
    )
    role = models.CharField(
        max_length=50,
        choices=ROLE_CHOICES,
        default='viewer'
    )
    added_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'list_collaborators'
        unique_together = ('list', 'user')
        verbose_name = 'List Collaborator'
        verbose_name_plural = 'List Collaborators'
        indexes = [
            models.Index(fields=['list']),
            models.Index(fields=['user']),
        ]
    
    def __str__(self):
        return f"{self.user} - {self.role} on {self.list.title}"


class ArchivedList(models.Model):
    """
    Stores deleted lists for analytics and recovery.
    """
    original_list_id = models.IntegerField(help_text='Original ID before archiving')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='archived_created_lists'
    )
    created_at = models.DateTimeField()
    deleted_at = models.DateTimeField(auto_now_add=True)
    deleted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='deleted_lists',
        help_text='Who deleted the list'
    )
    
    class Meta:
        db_table = 'archived_lists'
        verbose_name = 'Archived List'
        verbose_name_plural = 'Archived Lists'
        ordering = ['-deleted_at']
    
    def __str__(self):
        return f"Archived: {self.title}"


class ArchivedListItem(models.Model):
    """
    Stores deleted list items for analytics.
    """
    original_item_id = models.IntegerField(help_text='Original ID before archiving')
    list = models.ForeignKey(
        ArchivedList,
        on_delete=models.CASCADE,
        related_name='items'
    )
    content = models.TextField()
    is_completed = models.BooleanField(default=False)
    position = models.IntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='archived_created_items'
    )
    taken_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='archived_taken_items'
    )
    created_at = models.DateTimeField()
    last_modified = models.DateTimeField()
    deleted_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'archived_list_items'
        verbose_name = 'Archived List Item'
        verbose_name_plural = 'Archived List Items'
        ordering = ['-deleted_at']
    
    def __str__(self):
        return f"Archived: {self.content[:50]}"

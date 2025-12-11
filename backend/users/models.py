import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """
    Custom User model extending Django's AbstractUser.
    Uses UUID as primary key and adds profile fields.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=150, blank=True, null=True)
    date_of_birth = models.DateField(null=True, blank=True)
    profile_visibility = models.CharField(
        max_length=20,
        choices=[
            ('public', 'Public'),
            ('friends', 'Friends Only'),
            ('private', 'Private'),
        ],
        default='public'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    # Note: first_name, last_name, is_active inherited from AbstractUser
    email = models.EmailField(unique=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = [] # Username is NOT required, email is USERNAME_FIELD so it's required by default
    
    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
    
    def __str__(self):
        if self.first_name and self.last_name:
            return f"{self.first_name} {self.last_name}"
        return self.email


class Follow(models.Model):
    """
    Represents a follow relationship between users.
    """
    following_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='following',
        help_text='User who is following'
    )
    followed_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='followers',
        help_text='User being followed'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'follows'
        unique_together = ('following_user', 'followed_user')
        verbose_name = 'Follow'
        verbose_name_plural = 'Follows'
        indexes = [
            models.Index(fields=['following_user']),
            models.Index(fields=['followed_user']),
        ]
    
    def __str__(self):
        return f"{self.following_user} follows {self.followed_user}"

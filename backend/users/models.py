import hashlib
import secrets
import uuid

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class CustomUserManager(BaseUserManager):
    """Custom manager for User model where email is the unique identifier."""

    use_in_migrations = True

    def create_user(self, email=None, password=None, **extra_fields):
        if not email:
            raise ValueError('An email address is required.')
        normalized_email = self.normalize_email(email).strip().lower()
        extra_fields.setdefault('username', None)
        user = self.model(email=normalized_email, **extra_fields)
        if password is not None:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email=None, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractUser):
    """Custom User model using UUID primary keys and email authentication."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=150, blank=True, null=True)
    email = models.EmailField(unique=True)
    date_of_birth = models.DateField(null=True, blank=True)
    profile_visibility = models.CharField(
        max_length=20,
        choices=[
            ('public', 'Public'),
            ('friends', 'Friends Only'),
            ('private', 'Private'),
        ],
        default='public',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = CustomUserManager()

    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'

    def __str__(self):
        if self.first_name and self.last_name:
            return f'{self.first_name} {self.last_name}'
        return self.email


class Follow(models.Model):
    """Represents a directional follow relationship between two distinct users."""

    following_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='following',
        help_text='User who is following',
    )
    followed_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='followers',
        help_text='User being followed',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'follows'
        verbose_name = 'Follow'
        verbose_name_plural = 'Follows'
        constraints = [
            models.UniqueConstraint(
                fields=['following_user', 'followed_user'],
                name='unique_user_follow',
            ),
            models.CheckConstraint(
                condition=~models.Q(following_user=models.F('followed_user')),
                name='prevent_self_follow',
            ),
        ]

    def __str__(self):
        return f'{self.following_user} follows {self.followed_user}'


class PersonalAccessToken(models.Model):
    """Scoped Personal Access Token for MCP client authentication (hash-only storage)."""

    TOKEN_PREFIX = 'efli_pat_'
    MAX_ACTIVE_TOKENS_PER_USER = 5

    TIER_READ = 'read'
    TIER_WRITE = 'write'
    TIER_DELETE = 'delete'
    TIER_CHOICES = [
        (TIER_READ, 'Read'),
        (TIER_WRITE, 'Write'),
        (TIER_DELETE, 'Delete'),
    ]
    TIER_RANK = {
        TIER_READ: 1,
        TIER_WRITE: 2,
        TIER_DELETE: 3,
    }

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='personal_access_tokens',
    )
    name = models.CharField(max_length=100)
    prefix = models.CharField(max_length=16)
    token_hash = models.CharField(max_length=64, unique=True)
    tier = models.CharField(
        max_length=10,
        choices=TIER_CHOICES,
        default=TIER_READ,
    )
    expires_at = models.DateTimeField(null=True, blank=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'personal_access_tokens'
        verbose_name = 'Personal Access Token'
        verbose_name_plural = 'Personal Access Tokens'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'revoked_at']),
        ]

    def __str__(self):
        return f'{self.user.email} - {self.name} ({self.tier})'

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode('utf-8')).hexdigest()

    @classmethod
    def generate_token(cls) -> tuple[str, str, str]:
        raw_token = f'{cls.TOKEN_PREFIX}{secrets.token_urlsafe(32)}'
        prefix = raw_token[:16]
        token_hash = cls.hash_token(raw_token)
        return raw_token, prefix, token_hash

    @classmethod
    def active_for_user(cls, user):
        now = timezone.now()
        return cls.objects.filter(
            user=user,
            revoked_at__isnull=True,
        ).filter(
            models.Q(expires_at__isnull=True) | models.Q(expires_at__gt=now)
        )

    @property
    def is_expired(self) -> bool:
        return bool(self.expires_at and self.expires_at <= timezone.now())

    @property
    def is_active(self) -> bool:
        return self.revoked_at is None and not self.is_expired

from allauth.account.adapter import get_adapter
from allauth.account.utils import setup_user_email
from dj_rest_auth.registration.serializers import RegisterSerializer
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from users.models import Follow, PersonalAccessToken, User


class PublicUserSerializer(serializers.ModelSerializer):
    """Safe public user representation without PII (no email or date_of_birth)."""

    class Meta:
        model = User
        fields = ('id', 'first_name', 'last_name')
        read_only_fields = ('id', 'first_name', 'last_name')


UserSummarySerializer = PublicUserSerializer


class UserSerializer(serializers.ModelSerializer):
    """Full user profile serializer strictly for the authenticated user's own profile."""

    has_usable_password = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'first_name',
            'last_name',
            'date_of_birth',
            'profile_visibility',
            'has_usable_password',
            'created_at',
        )
        read_only_fields = ('id', 'email', 'has_usable_password', 'created_at')

    def get_has_usable_password(self, obj) -> bool:
        return obj.has_usable_password()


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    """Validated serializer for updating the authenticated user's own profile."""

    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    class Meta:
        model = User
        fields = ('first_name', 'last_name', 'date_of_birth', 'profile_visibility')


class CustomRegisterSerializer(RegisterSerializer):
    first_name = serializers.CharField(required=True, max_length=150)
    last_name = serializers.CharField(required=True, max_length=150)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    username = None

    def get_cleaned_data(self):
        data = super().get_cleaned_data()
        data.update({
            'first_name': self.validated_data.get('first_name', ''),
            'last_name': self.validated_data.get('last_name', ''),
            'date_of_birth': self.validated_data.get('date_of_birth', None),
        })
        return data

    def save(self, request):
        adapter = get_adapter()
        user = adapter.new_user(request)
        self.cleaned_data = self.get_cleaned_data()
        user = adapter.save_user(request, user, self, commit=False)
        user.username = None
        user.first_name = self.cleaned_data.get('first_name', '')
        user.last_name = self.cleaned_data.get('last_name', '')
        user.date_of_birth = self.cleaned_data.get('date_of_birth')
        if 'password1' in self.cleaned_data:
            try:
                adapter.clean_password(self.cleaned_data['password1'], user=user)
            except DjangoValidationError as exc:
                raise serializers.ValidationError(
                    detail=serializers.as_serializer_error(exc)
                )
        user.save()
        self.custom_signup(request, user)
        setup_user_email(request, user, [])
        return user


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for programmatic/admin user creation."""

    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)

    class Meta:
        model = User
        fields = ('email', 'password', 'first_name', 'last_name', 'date_of_birth')
        extra_kwargs = {
            'date_of_birth': {'required': False},
        }

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class FollowSerializer(serializers.ModelSerializer):
    """Serializer for Follow relationships using safe public user summaries."""

    following_user = PublicUserSerializer(read_only=True)
    followed_user = PublicUserSerializer(read_only=True)

    class Meta:
        model = Follow
        fields = ('id', 'following_user', 'followed_user', 'created_at')
        read_only_fields = ('id', 'created_at')


class PersonalAccessTokenSerializer(serializers.ModelSerializer):
    """Safe representation of a PersonalAccessToken (never exposes token_hash)."""

    class Meta:
        model = PersonalAccessToken
        fields = (
            'id',
            'name',
            'prefix',
            'tier',
            'expires_at',
            'last_used_at',
            'created_at',
        )
        read_only_fields = fields


class PersonalAccessTokenCreateSerializer(serializers.Serializer):
    """Validated payload for creating a new PersonalAccessToken."""

    ALLOWED_EXPIRY_DAYS = (30, 90, 365)

    name = serializers.CharField(max_length=100)
    tier = serializers.ChoiceField(
        choices=PersonalAccessToken.TIER_CHOICES,
        default=PersonalAccessToken.TIER_READ,
    )
    expiry_days = serializers.IntegerField(
        required=False,
        allow_null=True,
        default=90,
    )

    def validate_name(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Token name cannot be blank.')
        return trimmed

    def validate_expiry_days(self, value):
        if value is not None and value not in self.ALLOWED_EXPIRY_DAYS:
            raise serializers.ValidationError(
                'Expiry must be 30, 90, 365 days, or null (never).'
            )
        return value

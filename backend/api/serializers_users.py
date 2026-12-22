from dj_rest_auth.registration.serializers import RegisterSerializer
from rest_framework import serializers

from users.models import Follow, User


class PublicUserSerializer(serializers.ModelSerializer):
    """Safe public user representation without PII (no email or date_of_birth)."""

    class Meta:
        model = User
        fields = ('id', 'first_name', 'last_name')
        read_only_fields = ('id', 'first_name', 'last_name')


# Backwards-compatible alias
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

    def custom_signup(self, request, user):
        user.first_name = self.validated_data.get('first_name', '')
        user.last_name = self.validated_data.get('last_name', '')
        user.date_of_birth = self.validated_data.get('date_of_birth', None)
        user.save(update_fields=['first_name', 'last_name', 'date_of_birth'])


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for programmatic/admin user creation."""

    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ('email', 'password', 'first_name', 'last_name', 'date_of_birth')
        extra_kwargs = {
            'date_of_birth': {'required': False},
        }

    def create(self, validated_data):
        email = validated_data['email']
        if 'username' not in validated_data:
            validated_data['username'] = None
        return User.objects.create_user(**validated_data)


class FollowSerializer(serializers.ModelSerializer):
    """Serializer for Follow relationships using safe public user summaries."""

    following_user = PublicUserSerializer(read_only=True)
    followed_user = PublicUserSerializer(read_only=True)

    class Meta:
        model = Follow
        fields = ('id', 'following_user', 'followed_user', 'created_at')
        read_only_fields = ('id', 'created_at')

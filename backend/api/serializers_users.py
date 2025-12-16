from rest_framework import serializers
from users.models import User, Follow


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model."""
    class Meta:
        model = User
        fields = ('id', 'email', 'first_name', 'last_name', 
                  'date_of_birth', 'profile_visibility', 'created_at')
        read_only_fields = ('id', 'created_at')


class UserSummarySerializer(serializers.ModelSerializer):
    """Minimal serializer for user data in list summaries."""
    class Meta:
        model = User
        fields = ('id', 'first_name', 'last_name')
        read_only_fields = ('id', 'first_name', 'last_name')


from dj_rest_auth.registration.serializers import RegisterSerializer

class CustomRegisterSerializer(RegisterSerializer):
    first_name = serializers.CharField(required=True)
    last_name = serializers.CharField(required=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    username = None  # Explicitly disable username

    def get_cleaned_data(self):
        data = super().get_cleaned_data()
        data.update({
            'first_name': self.validated_data.get('first_name', ''),
            'last_name': self.validated_data.get('last_name', ''),
            'date_of_birth': self.validated_data.get('date_of_birth', None),
        })
        return data

    def save(self, request):
        user = super().save(request)
        user.first_name = self.validated_data.get('first_name', '')
        user.last_name = self.validated_data.get('last_name', '')
        user.date_of_birth = self.validated_data.get('date_of_birth', None)
        user.save()
        return user


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for user registration (legacy/admin usage)."""
    password = serializers.CharField(write_only=True, min_length=8)
    
    class Meta:
        model = User
        fields = ('email', 'password', 'first_name', 'last_name', 'date_of_birth')
        extra_kwargs = {
            'date_of_birth': {'required': False}
        }
    
    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        return user


class FollowSerializer(serializers.ModelSerializer):
    """Serializer for Follow model."""
    following_user = UserSerializer(read_only=True)
    followed_user = UserSerializer(read_only=True)
    
    class Meta:
        model = Follow
        fields = ('id', 'following_user', 'followed_user', 'created_at')
        read_only_fields = ('id', 'created_at')

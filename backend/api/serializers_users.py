from rest_framework import serializers
from users.models import User, Follow


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model."""
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 
                  'date_of_birth', 'profile_visibility', 'created_at')
        read_only_fields = ('id', 'created_at')


class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""
    password = serializers.CharField(write_only=True, min_length=8)
    
    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'first_name', 'last_name', 'date_of_birth')
    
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

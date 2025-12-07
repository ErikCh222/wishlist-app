from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from users.models import User, Follow
from api.serializers_users import UserSerializer, UserCreateSerializer, FollowSerializer


class UserViewSet(viewsets.ModelViewSet):
    """ViewSet for User model."""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    
    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        return UserSerializer
    
    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAuthenticated])
    def me(self, request):
        """Get current user profile."""
        serializer = self.get_serializer(request.user)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def follow(self, request, pk=None):
        """Follow a user."""
        user_to_follow = self.get_object()
        if user_to_follow == request.user:
            return Response({'error': 'Cannot follow yourself'}, status=status.HTTP_400_BAD_REQUEST)
        
        follow, created = Follow.objects.get_or_create(
            following_user=request.user,
            followed_user=user_to_follow
        )
        
        if not created:
            return Response({'error': 'Already following'}, status=status.HTTP_400_BAD_REQUEST)
        
        return Response({'status': 'following'}, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def unfollow(self, request, pk=None):
        """Unfollow a user."""
        user_to_unfollow = self.get_object()
        deleted, _ = Follow.objects.filter(
            following_user=request.user,
            followed_user=user_to_unfollow
        ).delete()
        
        if deleted:
            return Response({'status': 'unfollowed'})
        return Response({'error': 'Not following'}, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['get'])
    def followers(self, request, pk=None):
        """Get user's followers."""
        user = self.get_object()
        followers = Follow.objects.filter(followed_user=user)
        serializer = FollowSerializer(followers, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def following(self, request, pk=None):
        """Get users that this user follows."""
        user = self.get_object()
        following = Follow.objects.filter(following_user=user)
        serializer = FollowSerializer(following, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['patch'], permission_classes=[permissions.IsAuthenticated])
    def update_profile(self, request):
        """Update current user's profile information."""
        user = request.user
        allowed_fields = ['first_name', 'last_name', 'date_of_birth', 'profile_visibility']
        
        # Only update allowed fields
        for field in allowed_fields:
            if field in request.data:
                setattr(user, field, request.data[field])
        
        try:
            user.save()
            serializer = self.get_serializer(user)
            return Response(serializer.data)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def change_password(self, request):
        """Change current user's password."""
        user = request.user
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')
        
        if not old_password or not new_password:
            return Response({'error': 'Both old and new passwords are required'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        if not user.check_password(old_password):
            return Response({'error': 'Incorrect old password'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        user.set_password(new_password)
        user.save()
        return Response({'message': 'Password changed successfully'})
    
    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def delete_account(self, request):
        """Soft delete user account."""
        user = request.user
        password = request.data.get('password')
        
        if not password:
            return Response({'error': 'Password confirmation required'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        if not user.check_password(password):
            return Response({'error': 'Incorrect password'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Soft delete - set inactive
        user.is_active = False
        user.save()
        return Response({'message': 'Account deleted successfully'})

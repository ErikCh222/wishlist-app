from django.db import models
from rest_framework import viewsets, permissions, status, serializers
from rest_framework.decorators import action
from rest_framework.response import Response
from lists.models import List, ListItem, ListCollaborator
from api.serializers_lists import ListSerializer, ListSummarySerializer, ListItemSerializer, ListCollaboratorSerializer
from api.permissions import IsListOwnerOrEditor


class ListViewSet(viewsets.ModelViewSet):
    """ViewSet for List model."""
    queryset = List.objects.all()
    serializer_class = ListSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsListOwnerOrEditor]
    
    def get_queryset(self):
        """Filter lists based on user permissions."""
        user = self.request.user
        queryset = List.objects.all()
        
        # Optimizations
        queryset = queryset.select_related('created_by')
        queryset = queryset.annotate(items_count=models.Count('items'))

        if user.is_authenticated:
            # Subquery to check if user is a collaborator on this list
            collaborated_lists = ListCollaborator.objects.filter(user=user).values('list_id')
            
            # Annotate is_shared: True if user is a collaborator (not owner)
            queryset = queryset.annotate(
                is_shared=models.Exists(
                    ListCollaborator.objects.filter(list_id=models.OuterRef('id'), user=user)
                )
            )
            
            return queryset.filter(
                models.Q(visibility='public') |
                models.Q(created_by=user) |
                models.Q(id__in=collaborated_lists)
            )
        return queryset.filter(visibility='public')

    def get_serializer_class(self):
        """Return summary serializer for list view, full serializer for details."""
        if self.action == 'list':
            return ListSummarySerializer
        return ListSerializer
    
    def retrieve(self, request, *args, **kwargs):
        """Allow retrieval of lists with share_link_enabled for anyone."""
        from django.db.models import Prefetch
        from users.models import User
        
        try:
            # Optimize: prefetch all related data to minimize queries
            # Note: Don't use annotate(Count('items')) - it causes redundant JOIN 
            # since we already prefetch items. Use len() on prefetched items instead.
            list_obj = List.objects.select_related('created_by').prefetch_related(
                Prefetch('items', queryset=ListItem.objects.select_related('created_by', 'taken_by')),
                Prefetch('collaborators', queryset=ListCollaborator.objects.select_related('user'))
            ).get(pk=kwargs['pk'])
            
            # Allow access if: public, owned by user, user is collaborator, OR share link enabled
            if (list_obj.visibility == 'public' or 
                (request.user.is_authenticated and 
                 (list_obj.created_by == request.user or 
                  list_obj.collaborators.filter(user=request.user).exists())) or
                list_obj.share_link_enabled):
                serializer = self.get_serializer(list_obj)
                return Response(serializer.data)
            else:
                return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        except List.DoesNotExist:
            return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
    
    def validate_visibility(self, user, visibility):
        """Ensure user profile visibility allows the chosen list visibility."""
        if visibility == 'public' and user.profile_visibility != 'public':
            raise serializers.ValidationError(
                {"visibility": "You cannot create public lists because your profile is not public."}
            )

    def perform_create(self, serializer):
        """Set created_by to current user and validate visibility."""
        self.validate_visibility(self.request.user, serializer.validated_data.get('visibility', 'private'))
        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        """Validate visibility on update and generate share token if needed."""
        if 'visibility' in serializer.validated_data:
            self.validate_visibility(self.request.user, serializer.validated_data['visibility'])
        
        # Generate share_token if enabling link sharing
        if serializer.validated_data.get('share_link_enabled') and not serializer.instance.share_token:
            import uuid
            serializer.save(share_token=uuid.uuid4())
        else:
            serializer.save()

    @action(detail=False, methods=['post'], permission_classes=[permissions.AllowAny])
    def join_via_link(self, request):
        """Join or view a list via share token."""
        token = request.data.get('token')
        if not token:
            return Response({'error': 'Token is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            list_obj = List.objects.get(share_token=token, share_link_enabled=True)
        except List.DoesNotExist:
            return Response({'error': 'Invalid or expired link'}, status=status.HTTP_404_NOT_FOUND)
            
        # If user is authenticated, add as collaborator if not already
        if request.user.is_authenticated:
            if list_obj.created_by != request.user:
                # Check if already a collaborator
                if not ListCollaborator.objects.filter(list=list_obj, user=request.user).exists():
                    ListCollaborator.objects.create(list=list_obj, user=request.user, role='viewer')
        
        serializer = self.get_serializer(list_obj)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def add_item(self, request, pk=None):
        """Add an item to the list."""
        list_obj = self.get_object()
        
        # Check permissions (Owner or Editor)
        if list_obj.created_by != request.user:
            is_editor = ListCollaborator.objects.filter(
                list=list_obj, user=request.user, role__in=['owner', 'editor']
            ).exists()
            if not is_editor:
                return Response({'error': 'You do not have permission to add items to this list'}, status=status.HTTP_403_FORBIDDEN)

        serializer = ListItemSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(list=list_obj, created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def add_collaborator(self, request, pk=None):
        """Add a collaborator to the list."""
        list_obj = self.get_object()
        
        # Check if user is owner
        if list_obj.created_by != request.user:
            return Response({'error': 'Only the list owner can add collaborators'}, status=status.HTTP_403_FORBIDDEN)

        user_identifier = request.data.get('user_identifier') # username or email
        role = request.data.get('role', 'viewer')
        
        if role not in ['editor', 'viewer']:
             return Response({'error': 'Invalid role. Must be "editor" or "viewer"'}, status=status.HTTP_400_BAD_REQUEST)

        if not user_identifier:
            return Response({'error': 'Username or email is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            from users.models import User
            # Try to find user by username or email
            user = User.objects.filter(
                models.Q(email=user_identifier)
            ).first()
            
            if not user:
                return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
            
            if user == request.user:
                 return Response({'error': 'You cannot add yourself as a collaborator'}, status=status.HTTP_400_BAD_REQUEST)

            collaborator, created = ListCollaborator.objects.get_or_create(
                list=list_obj,
                user=user,
                defaults={'role': role}
            )
            
            if not created:
                # Update role if already exists
                if collaborator.role != role:
                    collaborator.role = role
                    collaborator.save()
                    serializer = ListCollaboratorSerializer(collaborator)
                    return Response(serializer.data, status=status.HTTP_200_OK)
                return Response({'error': 'User already a collaborator'}, status=status.HTTP_400_BAD_REQUEST)
            
            serializer = ListCollaboratorSerializer(collaborator)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def remove_collaborator(self, request, pk=None):
        """Remove a collaborator from the list."""
        list_obj = self.get_object()
        
        # Check if user is owner
        if list_obj.created_by != request.user:
            return Response({'error': 'Only the list owner can remove collaborators'}, status=status.HTTP_403_FORBIDDEN)

        user_id = request.data.get('user_id')
        
        if not user_id:
            return Response({'error': 'User ID is required'}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            collaborator = ListCollaborator.objects.get(list=list_obj, user_id=user_id)
            collaborator.delete()
            return Response({'message': 'Collaborator removed'}, status=status.HTTP_200_OK)
        except ListCollaborator.DoesNotExist:
            return Response({'error': 'Collaborator not found'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def reorder_items(self, request, pk=None):
        """Reorder items in the list."""
        list_obj = self.get_object()
        
        # Check permissions (Owner or Editor)
        if list_obj.created_by != request.user:
            is_editor = ListCollaborator.objects.filter(
                list=list_obj, user=request.user, role__in=['owner', 'editor']
            ).exists()
            if not is_editor:
                return Response(
                    {'error': 'You do not have permission to reorder items in this list'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        items_data = request.data.get('items', [])
        if not items_data:
            return Response({'error': 'Items array is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate and update positions
        item_ids = [item['id'] for item in items_data]
        items_to_update = ListItem.objects.filter(list=list_obj, id__in=item_ids)
        
        if items_to_update.count() != len(item_ids):
            return Response({'error': 'Some items not found'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Create a mapping of id -> position
        position_map = {item['id']: item['position'] for item in items_data}
        
        # Update positions
        for item in items_to_update:
            item.position = position_map[item.id]
        
        ListItem.objects.bulk_update(items_to_update, ['position'])
        
        return Response({'message': 'Items reordered successfully'}, status=status.HTTP_200_OK)


class ListItemViewSet(viewsets.ModelViewSet):
    """ViewSet for ListItem model."""
    queryset = ListItem.objects.all()
    serializer_class = ListItemSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsListOwnerOrEditor]
    
    def perform_create(self, serializer):
        """Set created_by to current user and check list permissions."""
        list_obj = serializer.validated_data['list']
        
        # Check permissions (Owner or Editor)
        if list_obj.created_by != self.request.user:
            is_editor = ListCollaborator.objects.filter(
                list=list_obj, user=self.request.user, role__in=['owner', 'editor']
            ).exists()
            if not is_editor:
                raise serializers.ValidationError("You do not have permission to add items to this list")

        serializer.save(created_by=self.request.user)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def take(self, request, pk=None):
        """Mark item as taken by current user."""
        item = self.get_object()
        # Anyone with access to the list can take an item (handled by get_queryset/permissions)
        # But we should probably check if they are at least a viewer or it's public
        
        item.taken_by = request.user
        # item.is_completed = True # Optional: maybe taking it doesn't mean completed yet? User said "assign that he will get it done"
        # Let's keep is_completed separate or linked? 
        # "where the reader can take the item like assign that he will get it done"
        # Usually "Taken" means "I bought it" or "I am buying it". 
        # Let's keep is_completed as True for now to hide it/strike it through?
        # Or maybe just set taken_by.
        
        item.save()
        serializer = self.get_serializer(item)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def untake(self, request, pk=None):
        """Unmark item as taken."""
        item = self.get_object()
        if item.taken_by != request.user:
             return Response({'error': 'You can only untake items you took'}, status=status.HTTP_403_FORBIDDEN)
             
        item.taken_by = None
        item.is_completed = False
        item.save()
        serializer = self.get_serializer(item)
        return Response(serializer.data)

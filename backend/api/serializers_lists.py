from rest_framework import serializers
from lists.models import List, ListItem, ListCollaborator
from api.serializers_users import UserSerializer, UserSummarySerializer


class ListItemSerializer(serializers.ModelSerializer):
    """Serializer for ListItem model."""
    created_by = UserSerializer(read_only=True)
    taken_by = UserSerializer(read_only=True)
    
    class Meta:
        model = ListItem
        fields = ('id', 'list', 'content', 'link', 'is_completed', 'position', 
                  'created_by', 'taken_by', 'created_at', 'last_modified')
        read_only_fields = ('id', 'list', 'created_at', 'last_modified')


class ListCollaboratorSerializer(serializers.ModelSerializer):
    """Serializer for ListCollaborator model."""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = ListCollaborator
        fields = ('id', 'user', 'role', 'added_at')
        read_only_fields = ('id', 'added_at')


class ListSummarySerializer(serializers.ModelSerializer):
    """Serializer for List model summary (no items)."""
    created_by = UserSummarySerializer(read_only=True)
    items_count = serializers.IntegerField(read_only=True)
    is_shared = serializers.BooleanField(read_only=True, default=False)
    
    class Meta:
        model = List
        fields = ('id', 'title', 'description', 'created_by', 'visibility', 
                  'item_taken_visibility', 'share_token', 'share_link_enabled', 
                  'created_at', 'items_count', 'is_shared')
        read_only_fields = ('id', 'created_at', 'share_token')


class ListSerializer(serializers.ModelSerializer):
    """Serializer for List model."""
    created_by = UserSerializer(read_only=True)
    collaborators = ListCollaboratorSerializer(many=True, read_only=True)
    items = ListItemSerializer(many=True, read_only=True)
    items_count = serializers.SerializerMethodField()
    
    class Meta:
        model = List
        fields = ('id', 'title', 'description', 'created_by', 'visibility', 
                  'item_taken_visibility', 'share_token', 'share_link_enabled', 
                  'created_at', 'items', 'items_count', 'collaborators')
        read_only_fields = ('id', 'created_at', 'share_token')
    
    def get_items_count(self, obj):
        # Use annotated value if available, otherwise use len() on prefetched items
        if hasattr(obj, 'items_count'):
            return obj.items_count
        # If items are prefetched, use len() to avoid extra query
        if 'items' in getattr(obj, '_prefetched_objects_cache', {}):
            return len(obj.items.all())
        return obj.items.count()

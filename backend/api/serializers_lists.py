from rest_framework import serializers
from lists.models import List, ListItem, ListCollaborator
from api.serializers_users import UserSerializer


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
        return obj.items.count()

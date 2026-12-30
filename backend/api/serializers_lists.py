from django.core.validators import URLValidator
from rest_framework import serializers

from api.permissions import is_list_owner, is_list_owner_or_editor
from api.serializers_users import PublicUserSerializer
from lists.models import List, ListCollaborator, ListItem


class ListItemSerializer(serializers.ModelSerializer):
    """Serializer for ListItem enforcing public user privacy and item_taken_visibility."""

    list = serializers.PrimaryKeyRelatedField(
        queryset=List.objects.all(),
        required=False,
    )
    content = serializers.CharField(max_length=1000)
    link = serializers.URLField(
        max_length=2000,
        required=False,
        allow_blank=True,
        allow_null=True,
        validators=[URLValidator(schemes=['http', 'https'])],
    )
    is_taken = serializers.SerializerMethodField()
    created_by = PublicUserSerializer(read_only=True)
    taken_by = PublicUserSerializer(read_only=True)

    class Meta:
        model = ListItem
        fields = (
            'id',
            'list',
            'content',
            'link',
            'is_completed',
            'position',
            'is_taken',
            'created_by',
            'taken_by',
            'created_at',
            'last_modified',
        )
        read_only_fields = (
            'id',
            'is_taken',
            'created_by',
            'taken_by',
            'created_at',
            'last_modified',
        )

    def get_is_taken(self, obj) -> bool:
        return obj.taken_by_id is not None

    def validate_list(self, value):
        if self.instance is not None and value != self.instance.list:
            raise serializers.ValidationError('Moving an item to another list is not allowed.')
        return value

    def to_representation(self, instance):
        data = super().to_representation(instance)
        list_obj = instance.list
        if not list_obj.item_taken_visibility:
            request = self.context.get('request')
            user = getattr(request, 'user', None)
            is_authenticated = bool(user and user.is_authenticated)
            is_taker = is_authenticated and instance.taken_by_id == user.id
            is_owner = is_authenticated and is_list_owner(list_obj, user)

            if is_owner and not is_taker:
                data['taken_by'] = None
                data['is_taken'] = False
            elif not is_taker:
                data['taken_by'] = None
                data['is_taken'] = instance.taken_by_id is not None
        return data


class ListCollaboratorSerializer(serializers.ModelSerializer):
    """Serializer for ListCollaborator using PublicUserSerializer."""

    user = PublicUserSerializer(read_only=True)

    class Meta:
        model = ListCollaborator
        fields = ('id', 'user', 'role', 'added_at')
        read_only_fields = ('id', 'added_at')


class _ShareTokenPrivacyMixin:
    """Hide share_token from callers who are neither the list owner nor an editor."""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        if not is_list_owner_or_editor(instance, user):
            data.pop('share_token', None)
        return data


class ListSummarySerializer(_ShareTokenPrivacyMixin, serializers.ModelSerializer):
    """Summary serializer for List (without items)."""

    description = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    created_by = PublicUserSerializer(read_only=True)
    items_count = serializers.IntegerField(read_only=True)
    is_shared = serializers.SerializerMethodField()

    class Meta:
        model = List
        fields = (
            'id',
            'title',
            'description',
            'created_by',
            'visibility',
            'item_taken_visibility',
            'share_token',
            'share_link_enabled',
            'created_at',
            'items_count',
            'is_shared',
        )
        read_only_fields = ('id', 'created_at', 'share_token')

    def get_is_shared(self, obj) -> bool:
        return getattr(obj, '_user_role', None) is not None


class ListSerializer(_ShareTokenPrivacyMixin, serializers.ModelSerializer):
    """Detailed serializer for List."""

    description = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    created_by = PublicUserSerializer(read_only=True)
    collaborators = ListCollaboratorSerializer(many=True, read_only=True)
    items = ListItemSerializer(many=True, read_only=True)
    items_count = serializers.SerializerMethodField()

    class Meta:
        model = List
        fields = (
            'id',
            'title',
            'description',
            'created_by',
            'visibility',
            'item_taken_visibility',
            'share_token',
            'share_link_enabled',
            'created_at',
            'items',
            'items_count',
            'collaborators',
        )
        read_only_fields = ('id', 'created_at', 'share_token')

    def to_representation(self, instance):
        # Bind parent List (including its prefetched collaborators) onto prefetched
        # child items so ListItemSerializer never runs N+1 queries per item.
        prefetched = getattr(instance, '_prefetched_objects_cache', {})
        if 'items' in prefetched:
            for item in prefetched['items']:
                item.list = instance
        return super().to_representation(instance)

    def get_items_count(self, obj):
        if hasattr(obj, 'items_count'):
            return obj.items_count
        if 'items' in getattr(obj, '_prefetched_objects_cache', {}):
            return len(obj.items.all())
        return obj.items.count()

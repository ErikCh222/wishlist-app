import uuid

from django.db import models, transaction
from django.db.models import Prefetch
from django.http import Http404
from django.utils import timezone
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from api.authentication import (
    PersonalAccessTokenScopePermission,
    forbid_pat_auth,
    pat_tier,
)
from api.permissions import (
    IsListOwnerOrEditor,
    can_view_list,
    extract_share_token,
    is_list_owner,
    is_list_owner_or_editor,
    parse_uuid,
)
from api.serializers_lists import (
    ListCollaboratorSerializer,
    ListItemSerializer,
    ListSerializer,
    ListSummarySerializer,
)
from lists.models import List, ListCollaborator, ListItem
from users.models import User

MAX_BULK_ITEMS = 200
BULK_UPDATE_ALLOWED_FIELDS = frozenset({'id', 'content', 'link', 'is_completed', 'position'})


class ListViewSet(viewsets.ModelViewSet):
    """ViewSet for wishlists with strict share-token and role-based authorization."""

    queryset = List.objects.all()
    serializer_class = ListSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        IsListOwnerOrEditor,
        PersonalAccessTokenScopePermission,
    ]

    def _with_detail_prefetches(self, queryset):
        return queryset.select_related('created_by').prefetch_related(
            Prefetch(
                'items',
                queryset=ListItem.objects.select_related('created_by', 'taken_by'),
            ),
            Prefetch('collaborators', queryset=ListCollaborator.objects.select_related('user')),
        )

    def get_queryset(self):
        user = self.request.user
        queryset = List.objects.select_related('created_by')

        if self.action == 'list':
            queryset = queryset.annotate(items_count=models.Count('items'))
            if user.is_authenticated:
                queryset = queryset.annotate(
                    _user_role=models.Subquery(
                        ListCollaborator.objects.filter(
                            list_id=models.OuterRef('id'),
                            user=user,
                        ).values('role')[:1]
                    ),
                )
        elif self.action in ('retrieve', 'update', 'partial_update', 'rotate_share_token'):
            queryset = self._with_detail_prefetches(queryset)

        if user.is_authenticated:
            collaborated_lists = ListCollaborator.objects.filter(user=user).values('list_id')
            if self.action == 'list' and self.request.query_params.get('scope') == 'mine':
                return queryset.filter(
                    models.Q(created_by=user)
                    | models.Q(id__in=collaborated_lists)
                )
            return queryset.filter(
                models.Q(visibility='public')
                | models.Q(created_by=user)
                | models.Q(id__in=collaborated_lists)
            )
        return queryset.filter(visibility='public')

    def get_object(self):
        if 'pk' in self.kwargs:
            try:
                int(self.kwargs['pk'])
            except (TypeError, ValueError):
                raise Http404
        return super().get_object()

    def get_serializer_class(self):
        if self.action == 'list':
            return ListSummarySerializer
        return ListSerializer

    def retrieve(self, request, *args, **kwargs):
        """
        Retrieve a list if public, owned/collaborated by requester, or accessed with
        a valid matching share_token when share_link_enabled is True.
        """
        try:
            list_pk = int(kwargs['pk'])
        except (KeyError, TypeError, ValueError):
            return Response(
                {'detail': 'Not found.', 'error': 'Not found'},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            list_obj = self._with_detail_prefetches(List.objects.all()).get(pk=list_pk)
        except List.DoesNotExist:
            return Response(
                {'detail': 'Not found.', 'error': 'Not found'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not can_view_list(list_obj, request):
            return Response(
                {'detail': 'Not found.', 'error': 'Not found'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = self.get_serializer(list_obj)
        return Response(serializer.data)

    def validate_visibility(self, owner: User, visibility: str):
        """Ensure the list owner's profile visibility permits the chosen list visibility."""
        if visibility == 'public' and owner.profile_visibility != 'public':
            raise serializers.ValidationError(
                {'visibility': 'Cannot make a list public while the list owner profile is not public.'}
            )

    def perform_create(self, serializer):
        self.validate_visibility(
            self.request.user,
            serializer.validated_data.get('visibility', 'private'),
        )
        save_kwargs = {'created_by': self.request.user}
        if serializer.validated_data.get('share_link_enabled'):
            save_kwargs['share_token'] = uuid.uuid4()
        instance = serializer.save(**save_kwargs)
        # Newly created lists have no items or collaborators; avoid 3 redundant SELECTs.
        instance._prefetched_objects_cache = {'items': [], 'collaborators': []}
        instance.items_count = 0

    def perform_update(self, serializer):
        if 'visibility' in serializer.validated_data:
            self.validate_visibility(
                serializer.instance.created_by,
                serializer.validated_data['visibility'],
            )

        if serializer.validated_data.get('share_link_enabled') and not serializer.instance.share_token:
            serializer.save(share_token=uuid.uuid4())
        else:
            serializer.save()

    @forbid_pat_auth
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def rotate_share_token(self, request, pk=None):
        """Rotate the list's share_token (owner only)."""
        list_obj = self.get_object()
        if not is_list_owner(list_obj, request.user):
            return Response(
                {
                    'detail': 'Only the list owner can rotate the share link.',
                    'error': 'Only the list owner can rotate the share link',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        list_obj.share_token = uuid.uuid4()
        list_obj.save(update_fields=['share_token'])
        serializer = self.get_serializer(list_obj)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(
        detail=False,
        methods=['post'],
        permission_classes=[permissions.AllowAny, PersonalAccessTokenScopePermission],
    )
    def join_via_link(self, request):
        """Join (if authenticated) or inspect a shared list using its UUID share token."""
        raw_token = request.data.get('token')
        if not raw_token:
            return Response(
                {'detail': 'Token is required.', 'error': 'Token is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token = parse_uuid(raw_token)
        if token is None:
            return Response(
                {'detail': 'Invalid or expired link.', 'error': 'Invalid or expired link'},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            list_obj = List.objects.only('id', 'created_by_id').get(
                share_token=token,
                share_link_enabled=True,
            )
        except List.DoesNotExist:
            return Response(
                {'detail': 'Invalid or expired link.', 'error': 'Invalid or expired link'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if request.user.is_authenticated and list_obj.created_by_id != request.user.id:
            with transaction.atomic():
                ListCollaborator.objects.get_or_create(
                    list=list_obj,
                    user=request.user,
                    defaults={'role': 'viewer'},
                )

        list_obj = self._with_detail_prefetches(List.objects.all()).get(pk=list_obj.pk)
        serializer = self.get_serializer(list_obj)
        return Response(serializer.data)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def add_item(self, request, pk=None):
        """Add an item to the list (owner or editor only)."""
        list_obj = self.get_object()
        if not is_list_owner_or_editor(list_obj, request.user):
            return Response(
                {
                    'detail': 'You do not have permission to add items to this list.',
                    'error': 'You do not have permission to add items to this list',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ListItemSerializer(data=request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        serializer.save(list=list_obj, created_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @pat_tier('write')
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def bulk_add_items(self, request, pk=None):
        """Atomically validate and add 1..200 items to the list (owner or editor only)."""
        list_obj = self.get_object()
        if not is_list_owner_or_editor(list_obj, request.user):
            return Response(
                {
                    'detail': 'You do not have permission to add items to this list.',
                    'error': 'You do not have permission to add items to this list',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        items_data = request.data.get('items')
        if not isinstance(items_data, list) or not (1 <= len(items_data) <= MAX_BULK_ITEMS):
            return Response(
                {'detail': f'items must be a list containing 1 to {MAX_BULK_ITEMS} entries.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(not isinstance(entry, dict) for entry in items_data):
            return Response(
                {'detail': 'Each item entry must be an object.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        context = self.get_serializer_context()
        serializer = ListItemSerializer(data=items_data, many=True, context=context)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            items_to_create = [
                ListItem(
                    list=list_obj,
                    created_by=request.user,
                    content=item_data['content'],
                    link=item_data.get('link'),
                    is_completed=item_data.get('is_completed', False),
                    position=item_data.get('position', 0),
                )
                for item_data in serializer.validated_data
            ]
            created_items = ListItem.objects.bulk_create(items_to_create)

        output = ListItemSerializer(created_items, many=True, context=context)
        return Response(output.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def add_collaborator(self, request, pk=None):
        """Add or update a collaborator on the list (owner only)."""
        list_obj = self.get_object()
        if not is_list_owner(list_obj, request.user):
            return Response(
                {
                    'detail': 'Only the list owner can add collaborators.',
                    'error': 'Only the list owner can add collaborators',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        user_id = request.data.get('user_id')
        user_identifier = str(request.data.get('user_identifier') or '').strip()
        role = request.data.get('role', 'viewer')

        if role not in ('editor', 'viewer'):
            return Response(
                {
                    'detail': 'Invalid role. Must be "editor" or "viewer".',
                    'error': 'Invalid role. Must be "editor" or "viewer"',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user_id and not user_identifier:
            return Response(
                {
                    'detail': 'Email or user ID is required.',
                    'error': 'Email or user ID is required',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        target_uuid = parse_uuid(user_id) or parse_uuid(user_identifier)
        if target_uuid is not None:
            target_user = User.objects.filter(id=target_uuid, is_active=True).first()
        else:
            target_user = User.objects.filter(
                email__iexact=user_identifier,
                is_active=True,
            ).first()

        if not target_user:
            return Response(
                {
                    'detail': 'Unable to add collaborator. Check the address and try again.',
                    'error': 'Unable to add collaborator. Check the address and try again.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.id == list_obj.created_by_id or target_user == request.user:
            return Response(
                {
                    'detail': 'You cannot add yourself as a collaborator.',
                    'error': 'You cannot add yourself as a collaborator',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            collaborator, created = ListCollaborator.objects.get_or_create(
                list=list_obj,
                user=target_user,
                defaults={'role': role},
            )
            if not created:
                if collaborator.role != role:
                    collaborator.role = role
                    collaborator.save(update_fields=['role'])
                    serializer = ListCollaboratorSerializer(collaborator)
                    return Response(serializer.data, status=status.HTTP_200_OK)
                return Response(
                    {
                        'detail': 'User is already a collaborator.',
                        'error': 'User already a collaborator',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        serializer = ListCollaboratorSerializer(collaborator)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @pat_tier('delete')
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def remove_collaborator(self, request, pk=None):
        """Remove a collaborator from the list (owner only)."""
        list_obj = self.get_object()
        if not is_list_owner(list_obj, request.user):
            return Response(
                {
                    'detail': 'Only the list owner can remove collaborators.',
                    'error': 'Only the list owner can remove collaborators',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        raw_user_id = request.data.get('user_id')
        if not raw_user_id:
            return Response(
                {'detail': 'User ID is required.', 'error': 'User ID is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        parsed_user_id = parse_uuid(raw_user_id)
        if parsed_user_id is None:
            return Response(
                {'detail': 'Collaborator not found.', 'error': 'Collaborator not found'},
                status=status.HTTP_404_NOT_FOUND,
            )

        deleted, _ = ListCollaborator.objects.filter(
            list=list_obj,
            user_id=parsed_user_id,
        ).delete()
        if not deleted:
            return Response(
                {'detail': 'Collaborator not found.', 'error': 'Collaborator not found'},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response({'message': 'Collaborator removed'}, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def reorder_items(self, request, pk=None):
        """Validate and atomically reorder items belonging to this list."""
        list_obj = self.get_object()
        if not is_list_owner_or_editor(list_obj, request.user):
            return Response(
                {
                    'detail': 'You do not have permission to reorder items in this list.',
                    'error': 'You do not have permission to reorder items in this list',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        items_data = request.data.get('items')
        if not isinstance(items_data, list) or not items_data or len(items_data) > 500:
            return Response(
                {
                    'detail': 'A non-empty items array is required.',
                    'error': 'Items array is required',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        position_map = {}
        for entry in items_data:
            if not isinstance(entry, dict):
                return Response(
                    {'detail': 'Each item entry must be an object with id and position.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raw_id = entry.get('id')
            raw_pos = entry.get('position')
            if (
                isinstance(raw_id, bool)
                or isinstance(raw_pos, bool)
                or not isinstance(raw_id, int)
                or not isinstance(raw_pos, int)
                or raw_pos < 0
            ):
                return Response(
                    {'detail': 'Each item must specify integer id and non-negative integer position.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if raw_id in position_map:
                return Response(
                    {'detail': 'Duplicate item IDs are not allowed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            position_map[raw_id] = raw_pos

        with transaction.atomic():
            items_to_update = list(
                ListItem.objects.select_for_update().filter(
                    list=list_obj,
                    id__in=position_map.keys(),
                )
            )
            if len(items_to_update) != len(position_map):
                return Response(
                    {
                        'detail': 'Some items do not belong to this list.',
                        'error': 'Some items not found',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            for item in items_to_update:
                item.position = position_map[item.id]

            ListItem.objects.bulk_update(items_to_update, ['position'])

        return Response({'message': 'Items reordered successfully'}, status=status.HTTP_200_OK)


class ListItemViewSet(viewsets.ModelViewSet):
    """ViewSet for wishlist items scoped strictly to accessible parent lists."""

    queryset = ListItem.objects.all()
    serializer_class = ListItemSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        IsListOwnerOrEditor,
        PersonalAccessTokenScopePermission,
    ]

    def get_queryset(self):
        user = self.request.user
        share_token = extract_share_token(self.request)
        queryset = ListItem.objects.select_related(
            'list',
            'list__created_by',
            'created_by',
            'taken_by',
        ).prefetch_related('list__collaborators')

        if self.request.query_params.get('taken_by') == 'me':
            if not user.is_authenticated:
                return queryset.none()
            return queryset.filter(taken_by=user)

        access_q = models.Q(list__visibility='public')
        if user.is_authenticated:
            collaborated_lists = ListCollaborator.objects.filter(user=user).values('list_id')
            access_q |= models.Q(list__created_by=user) | models.Q(list_id__in=collaborated_lists)
        if share_token is not None:
            access_q |= models.Q(
                list__share_link_enabled=True,
                list__share_token=share_token,
            )

        queryset = queryset.filter(access_q)

        list_param = self.request.query_params.get('list')
        if list_param is not None:
            try:
                queryset = queryset.filter(list_id=int(list_param))
            except (TypeError, ValueError):
                return queryset.none()

        return queryset

    def get_object(self):
        if 'pk' in self.kwargs:
            try:
                int(self.kwargs['pk'])
            except (TypeError, ValueError):
                raise Http404
        return super().get_object()

    def perform_create(self, serializer):
        list_obj = serializer.validated_data.get('list')
        if list_obj is None:
            raise serializers.ValidationError({'list': 'This field is required.'})

        if not is_list_owner_or_editor(list_obj, self.request.user):
            raise PermissionDenied('You do not have permission to add items to this list.')

        serializer.save(created_by=self.request.user)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def take(self, request, pk=None):
        """Atomically reserve an item if accessible and not already reserved by another user."""
        try:
            item_pk = int(pk)
        except (TypeError, ValueError):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            try:
                item = (
                    ListItem.objects.select_for_update(of=('self',))
                    .select_related('list', 'list__created_by', 'created_by', 'taken_by')
                    .get(pk=item_pk)
                )
            except ListItem.DoesNotExist:
                return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

            if not can_view_list(item.list, request):
                return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

            if item.taken_by_id is not None and item.taken_by_id != request.user.id:
                return Response(
                    {'detail': 'Item is already reserved.'},
                    status=status.HTTP_409_CONFLICT,
                )

            if item.taken_by_id != request.user.id:
                item.taken_by = request.user
                item.save(update_fields=['taken_by', 'last_modified'])

        serializer = self.get_serializer(item)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def untake(self, request, pk=None):
        """Release a reserved item (only allowed for the reserver or the list owner)."""
        try:
            item_pk = int(pk)
        except (TypeError, ValueError):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            try:
                item = (
                    ListItem.objects.select_for_update(of=('self',))
                    .select_related('list', 'list__created_by', 'created_by', 'taken_by')
                    .get(pk=item_pk)
                )
            except ListItem.DoesNotExist:
                return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

            is_taker = item.taken_by_id == request.user.id
            is_owner = is_list_owner(item.list, request.user)

            if not is_taker and not can_view_list(item.list, request):
                return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

            if not (is_taker or is_owner):
                return Response(
                    {
                        'detail': 'You can only release items you reserved.',
                        'error': 'You can only untake items you took',
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

            item.taken_by = None
            item.save(update_fields=['taken_by', 'last_modified'])

        serializer = self.get_serializer(item)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @pat_tier('write')
    @action(
        detail=False,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def bulk_update(self, request):
        """Atomically update 1..200 items across lists where the caller is owner or editor."""
        items_data = request.data.get('items')
        if not isinstance(items_data, list) or not (1 <= len(items_data) <= MAX_BULK_ITEMS):
            return Response(
                {'detail': f'items must be a list containing 1 to {MAX_BULK_ITEMS} entries.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ordered_ids = []
        entries_by_id = {}
        for entry in items_data:
            if not isinstance(entry, dict):
                return Response(
                    {'detail': 'Each item entry must be an object with an integer id.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raw_id = entry.get('id')
            if isinstance(raw_id, bool) or not isinstance(raw_id, int) or raw_id <= 0:
                return Response(
                    {'detail': 'Each item must specify a positive integer id.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if raw_id in entries_by_id:
                return Response(
                    {'detail': 'Duplicate item IDs are not allowed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            disallowed = set(entry.keys()) - BULK_UPDATE_ALLOWED_FIELDS
            if disallowed:
                return Response(
                    {'detail': f'Unsupported fields in bulk_update: {", ".join(sorted(disallowed))}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            ordered_ids.append(raw_id)
            entries_by_id[raw_id] = {k: v for k, v in entry.items() if k != 'id'}

        context = self.get_serializer_context()
        with transaction.atomic():
            locked_items = list(
                ListItem.objects.select_for_update(of=('self',))
                .select_related('list', 'list__created_by', 'created_by', 'taken_by')
                .prefetch_related('list__collaborators')
                .filter(id__in=ordered_ids)
            )
            items_by_id = {item.id: item for item in locked_items}
            if len(items_by_id) != len(ordered_ids):
                return Response(
                    {'detail': 'One or more items were not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            ordered_items = [items_by_id[item_id] for item_id in ordered_ids]
            for item in ordered_items:
                if not is_list_owner_or_editor(item.list, request.user):
                    return Response(
                        {'detail': 'You do not have permission to update one or more items.'},
                        status=status.HTTP_403_FORBIDDEN,
                    )

            validated_updates = []
            errors = {}
            for idx, item in enumerate(ordered_items):
                item_serializer = ListItemSerializer(
                    item,
                    data=entries_by_id[item.id],
                    partial=True,
                    context=context,
                )
                if not item_serializer.is_valid():
                    errors[str(idx)] = item_serializer.errors
                else:
                    validated_updates.append((item, item_serializer.validated_data))

            if errors:
                raise serializers.ValidationError({'items': errors})

            now = timezone.now()
            for item, data in validated_updates:
                for field in ('content', 'link', 'is_completed', 'position'):
                    if field in data:
                        setattr(item, field, data[field])
                item.last_modified = now

            ListItem.objects.bulk_update(
                ordered_items,
                ['content', 'link', 'is_completed', 'position', 'last_modified'],
            )

        output = ListItemSerializer(ordered_items, many=True, context=context)
        return Response(output.data, status=status.HTTP_200_OK)

    @pat_tier('delete')
    @action(
        detail=False,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, PersonalAccessTokenScopePermission],
    )
    def bulk_delete(self, request):
        """Atomically delete 1..200 items across lists where the caller is owner or editor."""
        if 'ids' in request.data:
            raw_ids = request.data.get('ids')
        else:
            raw_ids = request.data.get('item_ids')

        if not isinstance(raw_ids, list) or not (1 <= len(raw_ids) <= MAX_BULK_ITEMS):
            return Response(
                {'detail': f'ids must be a list containing 1 to {MAX_BULK_ITEMS} integer IDs.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ordered_ids = []
        seen_ids = set()
        for raw_id in raw_ids:
            if isinstance(raw_id, bool) or not isinstance(raw_id, int) or raw_id <= 0:
                return Response(
                    {'detail': 'All item IDs must be positive integers.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if raw_id in seen_ids:
                return Response(
                    {'detail': 'Duplicate item IDs are not allowed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            seen_ids.add(raw_id)
            ordered_ids.append(raw_id)

        with transaction.atomic():
            locked_items = list(
                ListItem.objects.select_for_update(of=('self',))
                .select_related('list', 'list__created_by')
                .prefetch_related('list__collaborators')
                .filter(id__in=ordered_ids)
            )
            if len(locked_items) != len(ordered_ids):
                return Response(
                    {'detail': 'One or more items were not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            for item in locked_items:
                if not is_list_owner_or_editor(item.list, request.user):
                    return Response(
                        {'detail': 'You do not have permission to delete one or more items.'},
                        status=status.HTTP_403_FORBIDDEN,
                    )

            ListItem.objects.filter(id__in=ordered_ids).delete()

        return Response(
            {'deleted_count': len(ordered_ids), 'deleted_ids': ordered_ids},
            status=status.HTTP_200_OK,
        )

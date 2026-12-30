import uuid

from rest_framework import permissions

from lists.models import ListCollaborator

OWNER_ONLY_LIST_FIELDS = frozenset({
    'visibility',
    'share_link_enabled',
    'item_taken_visibility',
})


def parse_uuid(raw_value):
    """Safely parse a string or UUID into a uuid.UUID, returning None if invalid."""
    if isinstance(raw_value, uuid.UUID):
        return raw_value
    if not raw_value or not isinstance(raw_value, str):
        return None
    try:
        return uuid.UUID(raw_value.strip())
    except (ValueError, AttributeError, TypeError):
        return None


def extract_share_token(request):
    """Extract and validate a share token from query params or X-Share-Token header."""
    if request is None:
        return None
    raw_token = None
    if hasattr(request, 'query_params'):
        raw_token = request.query_params.get('share_token')
    elif hasattr(request, 'GET'):
        raw_token = request.GET.get('share_token')

    if not raw_token:
        if hasattr(request, 'headers'):
            raw_token = request.headers.get('X-Share-Token')
        if not raw_token and hasattr(request, 'META'):
            raw_token = request.META.get('HTTP_X_SHARE_TOKEN')

    return parse_uuid(raw_token)


def get_user_list_role(list_obj, user):
    """
    Return the user's effective role on list_obj ('owner', 'editor', 'viewer', or None).
    Uses prefetched collaborators when available to avoid N+1 queries.
    """
    if not user or not user.is_authenticated:
        return None

    if list_obj.created_by_id == user.id:
        return 'owner'

    if hasattr(list_obj, '_user_role'):
        return list_obj._user_role

    prefetched = getattr(list_obj, '_prefetched_objects_cache', {})
    if 'collaborators' in prefetched:
        for collab in prefetched['collaborators']:
            if collab.user_id == user.id:
                return collab.role
        return None

    return (
        ListCollaborator.objects.filter(list=list_obj, user=user)
        .values_list('role', flat=True)
        .first()
    )


def is_list_owner(list_obj, user) -> bool:
    return get_user_list_role(list_obj, user) == 'owner'


def is_list_owner_or_editor(list_obj, user) -> bool:
    return get_user_list_role(list_obj, user) in ('owner', 'editor')


def can_view_list(list_obj, request) -> bool:
    """
    Determine whether the requester may read list_obj / its items:
    - Public list
    - Authenticated owner or collaborator
    - Share link enabled AND matching valid share_token provided
    """
    if list_obj.visibility == 'public':
        return True

    user = getattr(request, 'user', None)
    if get_user_list_role(list_obj, user) is not None:
        return True

    if list_obj.share_link_enabled and list_obj.share_token is not None:
        provided_token = extract_share_token(request)
        if provided_token is not None and provided_token == list_obj.share_token:
            return True

    return False


class IsListOwnerOrEditor(permissions.BasePermission):
    """
    Object-level permission for List and ListItem:
    - SAFE_METHODS require read access via can_view_list.
    - DELETE on List and changes to owner-only List settings require 'owner' role.
    - Creating/updating/deleting items or editing List title/description allows 'owner' or 'editor'.
    """

    def has_object_permission(self, request, view, obj):
        is_item = hasattr(obj, 'list')
        list_obj = obj.list if is_item else obj

        if request.method in permissions.SAFE_METHODS:
            return can_view_list(list_obj, request)

        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return False

        role = get_user_list_role(list_obj, user)
        if role not in ('owner', 'editor'):
            return False

        if not is_item:
            if request.method == 'DELETE':
                return role == 'owner'
            if role != 'owner' and hasattr(request, 'data'):
                if OWNER_ONLY_LIST_FIELDS.intersection(request.data.keys()):
                    return False

        return True

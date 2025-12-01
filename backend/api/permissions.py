from rest_framework import permissions
from lists.models import ListCollaborator

class IsListOwnerOrEditor(permissions.BasePermission):
    """
    Custom permission to only allow owners and editors to modify lists/items.
    Viewers can only read.
    """
    def has_object_permission(self, request, view, obj):
        # Read permissions are allowed to any request,
        # so we'll always allow GET, HEAD or OPTIONS requests.
        if request.method in permissions.SAFE_METHODS:
            return True

        # For items, check the parent list
        if hasattr(obj, 'list'):
            list_obj = obj.list
        else:
            # If obj is the List itself
            list_obj = obj

        # Owner has full access
        if list_obj.created_by == request.user:
            return True

        # Check for collaborators
        if request.user.is_authenticated:
            try:
                collaborator = ListCollaborator.objects.get(list=list_obj, user=request.user)
                # Editors can modify
                if collaborator.role in ['owner', 'editor']:
                    return True
            except ListCollaborator.DoesNotExist:
                pass

        return False

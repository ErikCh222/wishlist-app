from datetime import timedelta

from allauth.account.models import EmailAddress
from allauth.socialaccount.models import SocialAccount
from django.contrib.auth import update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import models, transaction
from django.http import Http404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.response import Response

from api.authentication import PersonalAccessTokenScopePermission, forbid_pat_auth
from api.permissions import parse_uuid
from api.serializers_users import (
    FollowSerializer,
    PersonalAccessTokenCreateSerializer,
    PersonalAccessTokenSerializer,
    PublicUserSerializer,
    UserProfileUpdateSerializer,
    UserSerializer,
)
from lists.models import List, ListCollaborator, ListItem
from users.models import Follow, PersonalAccessToken, User


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only ViewSet for active visible users, plus self-scoped account management actions.
    Arbitrary create/update/destroy on /api/users/<uuid>/ are disabled to prevent IDORs.
    """

    serializer_class = PublicUserSerializer
    permission_classes = [permissions.IsAuthenticated, PersonalAccessTokenScopePermission]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return User.objects.none()

        my_list_ids = List.objects.filter(
            models.Q(created_by=user) | models.Q(collaborators__user=user)
        ).values('id')

        return (
            User.objects.filter(is_active=True)
            .filter(
                models.Q(id=user.id)
                | models.Q(profile_visibility='public')
                | models.Q(created_lists__id__in=my_list_ids)
                | models.Q(collaborated_lists__list_id__in=my_list_ids)
            )
            .distinct()
        )

    def get_serializer_class(self):
        if self.action in ('me', 'update_profile'):
            return UserSerializer
        return PublicUserSerializer

    def get_object(self):
        if 'pk' in self.kwargs and parse_uuid(self.kwargs['pk']) is None:
            raise Http404
        return super().get_object()

    @action(detail=False, methods=['get'])
    def me(self, request):
        """Return the authenticated user's own profile."""
        serializer = UserSerializer(request.user, context=self.get_serializer_context())
        return Response(serializer.data)

    @action(
        detail=False,
        methods=['get'],
        url_path='me/stats',
    )
    def me_stats(self, request):
        """Return accurate dashboard/profile counts for the authenticated user."""
        user = request.user
        lists_created = List.objects.filter(created_by=user).count()
        items_reserved = ListItem.objects.filter(taken_by=user).count()
        collaborations = (
            ListCollaborator.objects.filter(user=user)
            .exclude(list__created_by=user)
            .count()
        )
        return Response({
            'lists_created': lists_created,
            'items_reserved': items_reserved,
            'collaborations': collaborations,
        })

    @forbid_pat_auth
    @action(
        detail=False,
        methods=['get', 'post'],
        url_path='me/api-keys',
    )
    def api_keys(self, request):
        """List active Personal Access Tokens or create a new one (web Token/Session auth only)."""
        if request.method == 'GET':
            tokens = PersonalAccessToken.active_for_user(request.user)
            serializer = PersonalAccessTokenSerializer(tokens, many=True)
            return Response(serializer.data)

        serializer = PersonalAccessTokenCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        with transaction.atomic():
            User.objects.select_for_update().get(pk=request.user.pk)
            active_count = PersonalAccessToken.active_for_user(request.user).count()
            if active_count >= PersonalAccessToken.MAX_ACTIVE_TOKENS_PER_USER:
                return Response(
                    {
                        'detail': (
                            f'Maximum of {PersonalAccessToken.MAX_ACTIVE_TOKENS_PER_USER} '
                            'active API keys allowed. Revoke an existing key first.'
                        ),
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            raw_token, prefix, token_hash = PersonalAccessToken.generate_token()
            expiry_days = validated['expiry_days']
            expires_at = (
                timezone.now() + timedelta(days=expiry_days)
                if expiry_days is not None
                else None
            )
            pat = PersonalAccessToken.objects.create(
                user=request.user,
                name=validated['name'],
                prefix=prefix,
                token_hash=token_hash,
                tier=validated['tier'],
                expires_at=expires_at,
            )

        data = PersonalAccessTokenSerializer(pat).data
        data['token'] = raw_token
        return Response(data, status=status.HTTP_201_CREATED)

    @forbid_pat_auth
    @action(
        detail=False,
        methods=['delete'],
        url_path=r'me/api-keys/(?P<token_id>[^/.]+)',
    )
    def api_key_detail(self, request, token_id=None):
        """Revoke one of the authenticated user's Personal Access Tokens."""
        parsed_id = parse_uuid(token_id)
        if parsed_id is None:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        pat = PersonalAccessToken.objects.filter(
            id=parsed_id,
            user=request.user,
            revoked_at__isnull=True,
        ).first()
        if pat is None:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        pat.revoked_at = timezone.now()
        pat.save(update_fields=['revoked_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'])
    def follow(self, request, pk=None):
        """Follow an active visible user."""
        user_to_follow = self.get_object()
        if user_to_follow == request.user:
            return Response(
                {'detail': 'Cannot follow yourself.', 'error': 'Cannot follow yourself'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _, created = Follow.objects.get_or_create(
            following_user=request.user,
            followed_user=user_to_follow,
        )
        if not created:
            return Response(
                {'detail': 'Already following.', 'error': 'Already following'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({'status': 'following'}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def unfollow(self, request, pk=None):
        """Unfollow a user."""
        user_to_unfollow = self.get_object()
        deleted, _ = Follow.objects.filter(
            following_user=request.user,
            followed_user=user_to_unfollow,
        ).delete()

        if deleted:
            return Response({'status': 'unfollowed'})
        return Response(
            {'detail': 'Not following.', 'error': 'Not following'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    @action(detail=True, methods=['get'])
    def followers(self, request, pk=None):
        """Return a visible user's followers without exposing PII."""
        user = self.get_object()
        followers = (
            Follow.objects.filter(followed_user=user, following_user__is_active=True)
            .select_related('following_user', 'followed_user')
        )
        serializer = FollowSerializer(followers, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def following(self, request, pk=None):
        """Return active users followed by a visible user without exposing PII."""
        user = self.get_object()
        following = (
            Follow.objects.filter(following_user=user, followed_user__is_active=True)
            .select_related('following_user', 'followed_user')
        )
        serializer = FollowSerializer(following, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['patch'])
    def update_profile(self, request):
        """Validate and update the authenticated user's profile fields."""
        serializer = UserProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            user = serializer.save()
            if user.profile_visibility != 'public':
                List.objects.filter(created_by=user, visibility='public').update(
                    visibility='private',
                )
        return Response(UserSerializer(user, context=self.get_serializer_context()).data)

    @forbid_pat_auth
    @action(detail=False, methods=['post'])
    def change_password(self, request):
        """Validate new password, update credentials, and rotate DRF token."""
        user = request.user
        if not user.has_usable_password():
            return Response(
                {
                    'detail': 'Password login is not enabled for this social account.',
                    'error': 'Password login is not enabled for this social account.',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')

        if not old_password or not new_password:
            return Response(
                {
                    'detail': 'Both old and new passwords are required.',
                    'error': 'Both old and new passwords are required',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.check_password(old_password):
            return Response(
                {
                    'detail': 'Incorrect old password.',
                    'error': 'Incorrect old password',
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            messages = list(exc.messages)
            return Response(
                {
                    'detail': messages[0],
                    'error': messages[0],
                    'new_password': messages,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=['password'])
            Token.objects.filter(user=user).delete()
            new_token = Token.objects.create(user=user)

        update_session_auth_hash(request, user)
        return Response({
            'detail': 'Password changed successfully.',
            'message': 'Password changed successfully',
            'key': new_token.key,
        })

    @forbid_pat_auth
    @action(detail=False, methods=['post'])
    def delete_account(self, request):
        """
        Soft-deactivate and anonymize the authenticated user's account, revoking tokens
        and social links. Supports password verification for local accounts and explicit
        confirmation for OAuth-only accounts.
        """
        user = request.user

        if user.has_usable_password():
            password = request.data.get('password')
            if not password:
                return Response(
                    {
                        'detail': 'Password confirmation required.',
                        'error': 'Password confirmation required',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not user.check_password(password):
                return Response(
                    {
                        'detail': 'Incorrect password.',
                        'error': 'Incorrect password',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            confirm = request.data.get('confirm')
            confirm_email = str(request.data.get('email') or '').strip().lower()
            is_confirmed = (
                confirm is True
                or str(confirm).strip().lower() == 'true'
                or (confirm_email and confirm_email == user.email.lower())
            )
            if not is_confirmed:
                return Response(
                    {
                        'detail': 'Explicit confirmation is required to delete this account.',
                        'error': 'Explicit confirmation is required to delete this account',
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        with transaction.atomic():
            Token.objects.filter(user=user).delete()
            PersonalAccessToken.objects.filter(user=user).delete()
            SocialAccount.objects.filter(user=user).delete()
            EmailAddress.objects.filter(user=user).delete()
            ListItem.objects.filter(taken_by=user).update(taken_by=None)
            List.objects.filter(created_by=user).update(
                visibility='private',
                share_link_enabled=False,
                share_token=None,
            )
            Follow.objects.filter(
                models.Q(following_user=user) | models.Q(followed_user=user)
            ).delete()

            user.is_active = False
            user.email = f'deleted_{user.id}@deleted.invalid'
            user.username = None
            user.first_name = ''
            user.last_name = ''
            user.date_of_birth = None
            user.set_unusable_password()
            user.save(
                update_fields=[
                    'is_active',
                    'email',
                    'username',
                    'first_name',
                    'last_name',
                    'date_of_birth',
                    'password',
                ]
            )

        return Response({
            'detail': 'Account deleted successfully.',
            'message': 'Account deleted successfully',
        })

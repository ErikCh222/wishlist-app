import uuid

from allauth.socialaccount.models import SocialAccount
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from lists.models import List, ListCollaborator, ListItem
from users.models import Follow

User = get_user_model()


class UserSecurityAndPrivacyTests(APITestCase):
    def setUp(self):
        self.alice = User.objects.create_user(
            username='alice',
            email='alice@example.com',
            password='StrongPassword123!',
            first_name='Alice',
            last_name='Owner',
            date_of_birth='1995-05-10',
            profile_visibility='public',
        )
        self.bob_private = User.objects.create_user(
            username='bob',
            email='bob@example.com',
            password='StrongPassword123!',
            first_name='Bob',
            last_name='Private',
            date_of_birth='1992-01-20',
            profile_visibility='private',
        )
        self.inactive_user = User.objects.create_user(
            username='ghost',
            email='ghost@example.com',
            password='StrongPassword123!',
            first_name='Ghost',
            last_name='Inactive',
            is_active=False,
            profile_visibility='public',
        )

    def test_unauthenticated_user_endpoints_rejected(self):
        for url in (
            '/api/users/',
            f'/api/users/{self.alice.id}/',
            f'/api/users/{self.alice.id}/followers/',
            f'/api/users/{self.alice.id}/following/',
            '/api/users/me/',
            '/api/users/me/stats/',
        ):
            resp = self.client.get(url)
            self.assertIn(
                resp.status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
                msg=f'Expected auth failure for {url}, got {resp.status_code}',
            )

    def test_idor_write_and_delete_on_user_viewset_disabled(self):
        self.client.force_authenticate(user=self.alice)
        patch_resp = self.client.patch(
            f'/api/users/{self.bob_private.id}/',
            {'email': 'hijacked@example.com'},
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        put_resp = self.client.put(
            f'/api/users/{self.bob_private.id}/',
            {'email': 'hijacked@example.com'},
        )
        self.assertEqual(put_resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        del_resp = self.client.delete(f'/api/users/{self.bob_private.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        create_resp = self.client.post(
            '/api/users/',
            {'email': 'new@example.com', 'password': 'StrongPassword123!'},
        )
        self.assertEqual(create_resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        self.bob_private.refresh_from_db()
        self.assertEqual(self.bob_private.email, 'bob@example.com')

    def test_user_list_respects_visibility_active_flag_and_strips_pii(self):
        self.client.force_authenticate(user=self.alice)
        resp = self.client.get('/api/users/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        returned_ids = {u['id'] for u in resp.data}
        self.assertIn(str(self.alice.id), returned_ids)
        self.assertNotIn(str(self.bob_private.id), returned_ids)
        self.assertNotIn(str(self.inactive_user.id), returned_ids)

        for entry in resp.data:
            self.assertNotIn('email', entry)
            self.assertNotIn('date_of_birth', entry)

        # Private profile cannot be fetched directly by unrelated user
        private_detail = self.client.get(f'/api/users/{self.bob_private.id}/')
        self.assertEqual(private_detail.status_code, status.HTTP_404_NOT_FOUND)

        # Invalid UUID returns 404, not 500
        bad_uuid = self.client.get('/api/users/not-a-valid-uuid/')
        self.assertEqual(bad_uuid.status_code, status.HTTP_404_NOT_FOUND)

        # Self /api/users/me/ still includes full own profile fields
        me_resp = self.client.get('/api/users/me/')
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data['email'], 'alice@example.com')
        self.assertEqual(me_resp.data['date_of_birth'], '1995-05-10')
        self.assertTrue(me_resp.data['has_usable_password'])

    def test_follow_serializers_do_not_leak_pii(self):
        charlie = User.objects.create_user(
            username='charlie',
            email='charlie@example.com',
            password='StrongPassword123!',
            first_name='Charlie',
            last_name='Public',
            date_of_birth='1990-03-03',
            profile_visibility='public',
        )
        Follow.objects.create(following_user=charlie, followed_user=self.alice)
        self.client.force_authenticate(user=self.alice)
        resp = self.client.get(f'/api/users/{self.alice.id}/followers/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertNotIn('email', resp.data[0]['following_user'])
        self.assertNotIn('date_of_birth', resp.data[0]['following_user'])

    def test_update_profile_enforces_serializer_validation_and_blocks_privilege_fields(self):
        self.client.force_authenticate(user=self.alice)
        bad_resp = self.client.patch(
            '/api/users/update_profile/',
            {'profile_visibility': 'everyone_on_earth'},
        )
        self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

        inject_resp = self.client.patch(
            '/api/users/update_profile/',
            {
                'first_name': 'Alicia',
                'email': 'attacker@example.com',
                'is_superuser': True,
                'is_staff': True,
            },
        )
        self.assertEqual(inject_resp.status_code, status.HTTP_200_OK)
        self.alice.refresh_from_db()
        self.assertEqual(self.alice.first_name, 'Alicia')
        self.assertEqual(self.alice.email, 'alice@example.com')
        self.assertFalse(self.alice.is_superuser)
        self.assertFalse(self.alice.is_staff)

    def test_change_password_validates_strength_and_rotates_token(self):
        old_token = Token.objects.create(user=self.alice)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {old_token.key}')

        weak_resp = self.client.post(
            '/api/users/change_password/',
            {'old_password': 'StrongPassword123!', 'new_password': '123'},
        )
        self.assertEqual(weak_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Token.objects.filter(key=old_token.key).exists())

        ok_resp = self.client.post(
            '/api/users/change_password/',
            {'old_password': 'StrongPassword123!', 'new_password': 'NewerStrongPass456!'},
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertIn('key', ok_resp.data)
        self.assertNotEqual(ok_resp.data['key'], old_token.key)
        self.assertFalse(Token.objects.filter(key=old_token.key).exists())

    def test_delete_account_supports_password_and_oauth_users_and_allows_reregistration(self):
        token = Token.objects.create(user=self.alice)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

        resp = self.client.post('/api/users/delete_account/', {'password': 'StrongPassword123!'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(Token.objects.filter(user=self.alice).exists())

        self.alice.refresh_from_db()
        self.assertFalse(self.alice.is_active)
        self.assertTrue(self.alice.email.endswith('@deleted.invalid'))

        # Original email can now be registered cleanly again
        self.client.credentials()
        reg_resp = self.client.post(
            '/api/auth/registration/',
            {
                'email': 'alice@example.com',
                'password1': 'FreshAccountPass123!',
                'password2': 'FreshAccountPass123!',
                'first_name': 'Alice',
                'last_name': 'Reborn',
            },
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)

        # OAuth-only user without usable password
        oauth_user = User.objects.create(
            email='oauth@example.com',
            first_name='OAuth',
            last_name='User',
        )
        oauth_user.set_unusable_password()
        oauth_user.save()
        SocialAccount.objects.create(user=oauth_user, provider='google', uid='google-uid-123')
        oauth_token = Token.objects.create(user=oauth_user)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {oauth_token.key}')
        unconfirmed = self.client.post('/api/users/delete_account/', {})
        self.assertEqual(unconfirmed.status_code, status.HTTP_400_BAD_REQUEST)

        confirmed = self.client.post('/api/users/delete_account/', {'confirm': True})
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK)
        oauth_user.refresh_from_db()
        self.assertFalse(oauth_user.is_active)
        self.assertFalse(Token.objects.filter(user=oauth_user).exists())
        self.assertFalse(SocialAccount.objects.filter(user=oauth_user).exists())

    def test_me_stats_returns_accurate_counts(self):
        my_list = List.objects.create(title='Mine', created_by=self.alice)
        other_list = List.objects.create(title='Bobs', created_by=self.bob_private)
        ListCollaborator.objects.create(list=other_list, user=self.alice, role='editor')
        item = ListItem.objects.create(
            list=other_list,
            content='Gift',
            created_by=self.bob_private,
            taken_by=self.alice,
        )
        self.assertIsNotNone(my_list.id)
        self.assertIsNotNone(item.id)

        self.client.force_authenticate(user=self.alice)
        resp = self.client.get('/api/users/me/stats/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(
            resp.data,
            {'lists_created': 1, 'items_reserved': 1, 'collaborations': 1},
        )


class ListAndItemAuthorizationTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            email='owner@example.com',
            password='StrongPassword123!',
            first_name='Owner',
            last_name='One',
            date_of_birth='1991-04-04',
            profile_visibility='public',
        )
        self.editor = User.objects.create_user(
            username='editor',
            email='editor@example.com',
            password='StrongPassword123!',
            first_name='Editor',
            last_name='Two',
            profile_visibility='public',
        )
        self.viewer = User.objects.create_user(
            username='viewer',
            email='viewer@example.com',
            password='StrongPassword123!',
            first_name='Viewer',
            last_name='Three',
            profile_visibility='public',
        )
        self.stranger = User.objects.create_user(
            username='stranger',
            email='stranger@example.com',
            password='StrongPassword123!',
            first_name='Stranger',
            last_name='Four',
            profile_visibility='public',
        )

        self.share_uuid = uuid.uuid4()
        self.private_shared_list = List.objects.create(
            title='Secret Birthday List',
            created_by=self.owner,
            visibility='private',
            share_link_enabled=True,
            share_token=self.share_uuid,
        )
        ListCollaborator.objects.create(
            list=self.private_shared_list,
            user=self.editor,
            role='editor',
        )
        ListCollaborator.objects.create(
            list=self.private_shared_list,
            user=self.viewer,
            role='viewer',
        )
        self.secret_item = ListItem.objects.create(
            list=self.private_shared_list,
            content='Noise Cancelling Headphones',
            created_by=self.owner,
        )

        self.public_list = List.objects.create(
            title='Public List',
            created_by=self.owner,
            visibility='public',
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )
        self.public_item = ListItem.objects.create(
            list=self.public_list,
            content='Public Book',
            created_by=self.owner,
        )

    def test_unauthenticated_items_endpoint_never_leaks_private_items_or_pii(self):
        resp = self.client.get('/api/items/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        item_ids = [item['id'] for item in resp.data]
        self.assertEqual(item_ids, [self.public_item.id])
        self.assertNotIn('email', resp.data[0]['created_by'])
        self.assertNotIn('date_of_birth', resp.data[0]['created_by'])

        # Direct GET on private item by stranger/anon returns 404
        direct_resp = self.client.get(f'/api/items/{self.secret_item.id}/')
        self.assertEqual(direct_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_share_link_requires_matching_share_token_and_hides_token_from_viewers(self):
        url = f'/api/lists/{self.private_shared_list.id}/'

        # Bare sequential ID enumeration must fail even when share_link_enabled=True
        bare_anon = self.client.get(url)
        self.assertEqual(bare_anon.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=self.stranger)
        bare_stranger = self.client.get(url)
        self.assertEqual(bare_stranger.status_code, status.HTTP_404_NOT_FOUND)

        # Malformed or wrong token must 404 cleanly (no 500)
        bad_token = self.client.get(f'{url}?share_token=not-a-uuid')
        self.assertEqual(bad_token.status_code, status.HTTP_404_NOT_FOUND)

        wrong_token = self.client.get(f'{url}?share_token={uuid.uuid4()}')
        self.assertEqual(wrong_token.status_code, status.HTTP_404_NOT_FOUND)

        # Valid query token or X-Share-Token header grants read access without leaking share_token or PII
        valid_query = self.client.get(f'{url}?share_token={self.share_uuid}')
        self.assertEqual(valid_query.status_code, status.HTTP_200_OK)
        self.assertNotIn('share_token', valid_query.data)
        self.assertNotIn('email', valid_query.data['created_by'])
        for collab in valid_query.data['collaborators']:
            self.assertNotIn('email', collab['user'])

        valid_header = self.client.get(url, HTTP_X_SHARE_TOKEN=str(self.share_uuid))
        self.assertEqual(valid_header.status_code, status.HTTP_200_OK)

        # Public list summary/detail also hides share_token from non-owner/non-editor
        pub_resp = self.client.get(f'/api/lists/{self.public_list.id}/')
        self.assertEqual(pub_resp.status_code, status.HTTP_200_OK)
        self.assertNotIn('share_token', pub_resp.data)

        # Owner sees share_token and can rotate it, revoking the old link
        self.client.force_authenticate(user=self.owner)
        owner_resp = self.client.get(url)
        self.assertEqual(owner_resp.data['share_token'], str(self.share_uuid))

        rotate_resp = self.client.post(f'{url}rotate_share_token/')
        self.assertEqual(rotate_resp.status_code, status.HTTP_200_OK)
        new_token = rotate_resp.data['share_token']
        self.assertNotEqual(new_token, str(self.share_uuid))

        self.client.force_authenticate(user=self.stranger)
        old_link_resp = self.client.get(f'{url}?share_token={self.share_uuid}')
        self.assertEqual(old_link_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_editor_cannot_delete_list_or_change_owner_only_settings(self):
        url = f'/api/lists/{self.private_shared_list.id}/'
        self.client.force_authenticate(user=self.editor)

        # Editor can update title/description
        ok_patch = self.client.patch(url, {'title': 'Updated Title'})
        self.assertEqual(ok_patch.status_code, status.HTTP_200_OK)

        # Editor cannot modify visibility, share_link_enabled, item_taken_visibility, or rotate token
        for payload in (
            {'visibility': 'public'},
            {'share_link_enabled': False},
            {'item_taken_visibility': False},
        ):
            forbidden = self.client.patch(url, payload)
            self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.assertEqual(
            self.client.post(f'{url}rotate_share_token/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_visibility_validation_checks_list_owner_not_collaborator_owner(self):
        private_owner = User.objects.create_user(
            username='privowner',
            email='privowner@example.com',
            password='StrongPassword123!',
            profile_visibility='private',
        )
        lst = List.objects.create(
            title='Co-owned List',
            created_by=private_owner,
            visibility='private',
        )
        ListCollaborator.objects.create(list=lst, user=self.owner, role='owner')

        # self.owner has public profile, but lst.created_by has private profile -> must fail!
        self.client.force_authenticate(user=self.owner)
        resp = self.client.patch(f'/api/lists/{lst.id}/', {'visibility': 'public'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_item_taken_visibility_surprise_mode_enforced(self):
        self.private_shared_list.item_taken_visibility = False
        self.private_shared_list.save()
        self.secret_item.taken_by = self.viewer
        self.secret_item.save()

        url = f'/api/lists/{self.private_shared_list.id}/'

        # Owner should NOT see who took it or that it is taken (surprise mode)
        self.client.force_authenticate(user=self.owner)
        owner_item = self.client.get(url).data['items'][0]
        self.assertIsNone(owner_item['taken_by'])
        self.assertFalse(owner_item['is_taken'])

        # Editor (another collaborator) sees is_taken=True, but taken_by=None
        self.client.force_authenticate(user=self.editor)
        editor_item = self.client.get(url).data['items'][0]
        self.assertIsNone(editor_item['taken_by'])
        self.assertTrue(editor_item['is_taken'])

        # The taker (viewer) still sees themselves in taken_by and is_taken=True
        self.client.force_authenticate(user=self.viewer)
        taker_item = self.client.get(url).data['items'][0]
        self.assertEqual(taker_item['taken_by']['id'], str(self.viewer.id))
        self.assertTrue(taker_item['is_taken'])

    def test_direct_item_create_permissions_and_taken_by_me_filter(self):
        # Viewer cannot create item via POST /api/items/
        self.client.force_authenticate(user=self.viewer)
        forbidden = self.client.post(
            '/api/items/',
            {'list': self.private_shared_list.id, 'content': 'Sneaky Item'},
        )
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Editor can create item via POST /api/items/ without KeyError
        self.client.force_authenticate(user=self.editor)
        created = self.client.post(
            '/api/items/',
            {
                'list': self.private_shared_list.id,
                'content': 'Board Game',
                'link': 'https://example.com/game',
            },
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)

        # Unsafe link schemes rejected
        bad_scheme = self.client.post(
            '/api/items/',
            {
                'list': self.private_shared_list.id,
                'content': 'XSS Link',
                'link': 'ftp://files.example.com/payload',
            },
        )
        self.assertEqual(bad_scheme.status_code, status.HTTP_400_BAD_REQUEST)

        # Cannot move item to a different list via PATCH
        move_resp = self.client.patch(
            f"/api/items/{created.data['id']}/",
            {'list': self.public_list.id},
        )
        self.assertEqual(move_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # ?taken_by=me returns only requester's reserved items
        self.secret_item.taken_by = self.viewer
        self.secret_item.save()
        self.public_item.taken_by = self.editor
        self.public_item.save()

        self.client.force_authenticate(user=self.viewer)
        mine = self.client.get('/api/items/?taken_by=me')
        self.assertEqual(mine.status_code, status.HTTP_200_OK)
        self.assertEqual([i['id'] for i in mine.data], [self.secret_item.id])

    def test_take_and_untake_enforce_list_access_conflict_and_preserve_is_completed(self):
        # Stranger cannot take item on private list
        self.client.force_authenticate(user=self.stranger)
        stranger_take = self.client.post(f'/api/items/{self.secret_item.id}/take/')
        self.assertEqual(stranger_take.status_code, status.HTTP_404_NOT_FOUND)

        # Stranger WITH valid share_token can take item
        shared_take = self.client.post(
            f'/api/items/{self.secret_item.id}/take/?share_token={self.share_uuid}'
        )
        self.assertEqual(shared_take.status_code, status.HTTP_200_OK)

        # Viewer trying to claim already-reserved item gets 409 Conflict
        self.client.force_authenticate(user=self.viewer)
        conflict = self.client.post(f'/api/items/{self.secret_item.id}/take/')
        self.assertEqual(conflict.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(conflict.data, {'detail': 'Item is already reserved.'})

        # Unrelated viewer cannot untake stranger's reservation
        forbidden_untake = self.client.post(f'/api/items/{self.secret_item.id}/untake/')
        self.assertEqual(forbidden_untake.status_code, status.HTTP_403_FORBIDDEN)

        # Mark item completed, then owner untakes -> is_completed stays True
        self.secret_item.is_completed = True
        self.secret_item.save()

        self.client.force_authenticate(user=self.owner)
        owner_untake = self.client.post(f'/api/items/{self.secret_item.id}/untake/')
        self.assertEqual(owner_untake.status_code, status.HTTP_200_OK)
        self.secret_item.refresh_from_db()
        self.assertIsNone(self.secret_item.taken_by)
        self.assertTrue(self.secret_item.is_completed)

    def test_malformed_inputs_return_4xx_instead_of_500(self):
        self.client.force_authenticate(user=self.owner)

        self.assertEqual(self.client.get('/api/lists/not-an-int/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get('/api/items/temp-123/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.post('/api/lists/join_via_link/', {'token': 'not-a-uuid'}).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.post(
                f'/api/lists/{self.private_shared_list.id}/remove_collaborator/',
                {'user_id': 'not-a-uuid'},
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        for bad_items in (
            'not-a-list',
            [{'id': 'temp-1', 'position': 0}],
            [{'id': self.secret_item.id}],
            [{'id': self.public_item.id, 'position': 0}],
        ):
            resp = self.client.post(
                f'/api/lists/{self.private_shared_list.id}/reorder_items/',
                {'items': bad_items},
                format='json',
            )
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

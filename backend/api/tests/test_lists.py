import uuid

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from lists.models import List, ListCollaborator, ListItem

User = get_user_model()


class ListTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='user1@example.com',
            password='StrongPassword123!',
            first_name='User',
            last_name='One',
            profile_visibility='public',
        )
        self.user2 = User.objects.create_user(
            email='user2@example.com',
            password='StrongPassword123!',
            first_name='User',
            last_name='Two',
            profile_visibility='private',
        )
        self.list_url = '/api/lists/'
        self.client.force_authenticate(user=self.user1)

    def test_create_list(self):
        data = {
            'title': 'My Wishlist',
            'description': 'Birthday ideas',
            'visibility': 'public',
        }
        with self.assertNumQueries(1):
            response = self.client.post(self.list_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['items'], [])
        self.assertEqual(response.data['items_count'], 0)
        self.assertEqual(response.data['collaborators'], [])
        created = List.objects.get()
        self.assertEqual(created.created_by, self.user1)
        self.assertEqual(created.description, 'Birthday ideas')

    def test_list_endpoint_avoids_n_plus_one_and_respects_scope_mine(self):
        owned = List.objects.create(
            title='Owned',
            created_by=self.user1,
            visibility='private',
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )
        shared_editor = List.objects.create(
            title='Shared Editor',
            created_by=self.user2,
            visibility='private',
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )
        ListCollaborator.objects.create(list=shared_editor, user=self.user1, role='editor')

        shared_viewer = List.objects.create(
            title='Shared Viewer',
            created_by=self.user2,
            visibility='private',
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )
        ListCollaborator.objects.create(list=shared_viewer, user=self.user1, role='viewer')

        other_public = List.objects.create(
            title='Stranger Public',
            created_by=self.user2,
            visibility='public',
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )

        # Single query regardless of number of non-owned lists (no N+1 on list_collaborators).
        with self.assertNumQueries(1):
            resp = self.client.get(self.list_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        by_id = {item['id']: item for item in resp.data}
        self.assertEqual(set(by_id.keys()), {owned.id, shared_editor.id, shared_viewer.id, other_public.id})
        self.assertIn('share_token', by_id[owned.id])
        self.assertIn('share_token', by_id[shared_editor.id])
        self.assertNotIn('share_token', by_id[shared_viewer.id])
        self.assertNotIn('share_token', by_id[other_public.id])
        self.assertFalse(by_id[owned.id]['is_shared'])
        self.assertTrue(by_id[shared_editor.id]['is_shared'])
        self.assertTrue(by_id[shared_viewer.id]['is_shared'])
        self.assertFalse(by_id[other_public.id]['is_shared'])

        # scope=mine excludes strangers' public lists.
        with self.assertNumQueries(1):
            mine_resp = self.client.get(f'{self.list_url}?scope=mine')
        self.assertEqual(mine_resp.status_code, status.HTTP_200_OK)
        mine_ids = {item['id'] for item in mine_resp.data}
        self.assertEqual(mine_ids, {owned.id, shared_editor.id, shared_viewer.id})

    def test_create_list_description_max_length_validation(self):
        response = self.client.post(
            self.list_url,
            {'title': 'Oversized', 'description': 'd' * 2001, 'visibility': 'private'},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_list_visibility_validation(self):
        self.client.force_authenticate(user=self.user2)
        data = {'title': 'My Public Wishlist', 'visibility': 'public'}
        response = self.client.post(self.list_url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_access_permissions(self):
        private_list = List.objects.create(
            title='Private',
            created_by=self.user1,
            visibility='private',
        )
        self.client.force_authenticate(user=self.user2)
        response = self.client.get(f'/api/lists/{private_list.id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_collaborator_access(self):
        private_list = List.objects.create(
            title='Shared Private',
            created_by=self.user1,
            visibility='private',
        )
        ListCollaborator.objects.create(list=private_list, user=self.user2, role='viewer')

        self.client.force_authenticate(user=self.user2)
        response = self.client.get(f'/api/lists/{private_list.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_share_link(self):
        list_obj = List.objects.create(
            title='Link Shared',
            created_by=self.user1,
            visibility='private',
            share_link_enabled=False,
        )
        response = self.client.patch(
            f'/api/lists/{list_obj.id}/',
            {'share_link_enabled': True},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        token = response.data['share_token']
        self.assertTrue(token)

        self.client.force_authenticate(user=self.user2)
        join_response = self.client.post('/api/lists/join_via_link/', {'token': token})
        self.assertEqual(join_response.status_code, status.HTTP_200_OK)
        self.assertTrue(
            ListCollaborator.objects.filter(list=list_obj, user=self.user2).exists()
        )

    def test_retrieve_and_join_via_link_have_no_n_plus_one_queries(self):
        list_obj = List.objects.create(
            title='Perf List',
            created_by=self.user1,
            visibility='private',
            item_taken_visibility=False,
            share_link_enabled=True,
            share_token=uuid.uuid4(),
        )
        ListCollaborator.objects.create(list=list_obj, user=self.user2, role='viewer')
        for idx in range(15):
            ListItem.objects.create(
                list=list_obj,
                content=f'Item {idx}',
                created_by=self.user1,
                taken_by=self.user2 if idx % 2 == 0 else None,
                position=idx,
            )

        self.client.force_authenticate(user=self.user2)
        # Constant 3 queries: 1 List + created_by, 1 Prefetch items, 1 Prefetch collaborators
        with self.assertNumQueries(3):
            resp = self.client.get(f'/api/lists/{list_obj.id}/')
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            self.assertEqual(len(resp.data['items']), 15)


class ListItemTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='itemowner@example.com',
            password='StrongPassword123!',
            profile_visibility='public',
        )
        self.user2 = User.objects.create_user(
            email='itemtaker@example.com',
            password='StrongPassword123!',
            profile_visibility='public',
        )
        self.list = List.objects.create(
            title='My List',
            created_by=self.user1,
            visibility='public',
        )
        self.item = ListItem.objects.create(
            list=self.list,
            content='Item 1',
            created_by=self.user1,
        )

    def test_add_item_persists_content_and_link(self):
        self.client.force_authenticate(user=self.user1)
        add_url = f'/api/lists/{self.list.id}/add_item/'
        data = {'content': 'New Item', 'link': 'https://example.com/product'}
        response = self.client.post(add_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ListItem.objects.count(), 2)

        created = ListItem.objects.get(id=response.data['id'])
        self.assertEqual(created.content, 'New Item')
        self.assertEqual(created.link, 'https://example.com/product')

    def test_add_item_enforces_content_max_length(self):
        self.client.force_authenticate(user=self.user1)
        response = self.client.post(
            f'/api/lists/{self.list.id}/add_item/',
            {'content': 'c' * 1001},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_take_item(self):
        self.client.force_authenticate(user=self.user2)
        response = self.client.post(f'/api/items/{self.item.id}/take/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.item.refresh_from_db()
        self.assertEqual(self.item.taken_by, self.user2)

    def test_untake_item(self):
        self.item.taken_by = self.user2
        self.item.save()

        self.client.force_authenticate(user=self.user2)
        response = self.client.post(f'/api/items/{self.item.id}/untake/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.item.refresh_from_db()
        self.assertIsNone(self.item.taken_by)

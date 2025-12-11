from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from lists.models import List, ListItem, ListCollaborator
User = get_user_model()
class ListTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(username='user1', email='user1@example.com', password='password123', profile_visibility='public')
        self.user2 = User.objects.create_user(username='user2', email='user2@example.com', password='password123', profile_visibility='private')
        
        self.list_url = '/api/lists/'
        
        self.client.force_authenticate(user=self.user1)
    def test_create_list(self):
        """
        Ensure we can create a list.
        """
        data = {'title': 'My Wishlist', 'visibility': 'public'}
        response = self.client.post(self.list_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(List.objects.count(), 1)
        self.assertEqual(List.objects.get().created_by, self.user1)
    def test_create_list_visibility_validation(self):
        """
        Ensure private profile users cannot create public lists.
        """
        self.client.force_authenticate(user=self.user2)
        data = {'title': 'My Public Wishlist', 'visibility': 'public'}
        response = self.client.post(self.list_url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    def test_list_access_permissions(self):
        """
        Ensure private lists are not visible to others unless shared.
        """
        # User 1 creates private list
        private_list = List.objects.create(title="Private", created_by=self.user1, visibility='private')
        
        # User 2 tries to access
        self.client.force_authenticate(user=self.user2)
        url = f'/api/lists/{private_list.id}/'
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND) # ViewSet returns 404/error for invisible
    def test_collaborator_access(self):
        """
        Ensure collaborators can access private lists.
        """
        private_list = List.objects.create(title="Shared Private", created_by=self.user1, visibility='private')
        ListCollaborator.objects.create(list=private_list, user=self.user2, role='viewer')
        
        self.client.force_authenticate(user=self.user2)
        url = f'/api/lists/{private_list.id}/'
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    def test_share_link(self):
        """
        Ensure share link works.
        """
        # Enable share link
        list_obj = List.objects.create(title="Link Shared", created_by=self.user1, visibility='private', share_link_enabled=False)
        
        update_url = f'/api/lists/{list_obj.id}/'
        data = {'share_link_enabled': True}
        response = self.client.patch(update_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['share_token'])
        
        token = response.data['share_token']
        
        # User 2 joins via link
        self.client.force_authenticate(user=self.user2)
        join_url = '/api/lists/join_via_link/'
        response = self.client.post(join_url, {'token': token})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check if added as collaborator
        self.assertTrue(ListCollaborator.objects.filter(list=list_obj, user=self.user2).exists())
class ListItemTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(username='user1', email='user1@example.com', password='password123')
        self.user2 = User.objects.create_user(username='user2', email='user2@example.com', password='password123')
        self.list = List.objects.create(title="My List", created_by=self.user1)
        self.item = ListItem.objects.create(list=self.list, content="Item 1", created_by=self.user1)
        
        self.items_url = '/api/items/'
    def test_add_item(self):
        """
        Ensure owner can add items.
        """
        self.client.force_authenticate(user=self.user1)
        add_url = f'/api/lists/{self.list.id}/add_item/'
        data = {'content': 'New Item', 'description': 'Desc', 'url': 'http://example.com'}
        response = self.client.post(add_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ListItem.objects.count(), 2)
    def test_take_item(self):
        """
        Ensure user can take an item.
        """
        # Make list public or shared so user2 can access
        self.list.visibility = 'public'
        self.list.save()
        
        self.client.force_authenticate(user=self.user2)
        take_url = f'/api/items/{self.item.id}/take/'
        response = self.client.post(take_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.item.refresh_from_db()
        self.assertEqual(self.item.taken_by, self.user2)
    def test_untake_item(self):
        """
        Ensure user can untake their item.
        """
        self.item.taken_by = self.user2
        self.item.save()
        
        self.client.force_authenticate(user=self.user2)
        untake_url = f'/api/items/{self.item.id}/untake/'
        response = self.client.post(untake_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.item.refresh_from_db()
        self.assertIsNone(self.item.taken_by)
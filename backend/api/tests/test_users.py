from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from users.models import Follow
User = get_user_model()
class UserTests(APITestCase):

    def setUp(self):
        self.user1_data = {
            'username': 'user1',
            'email': 'user1@example.com',
            'password': 'password123',
            'first_name': 'Multi',
            'last_name': 'Test'
        }
        self.user1 = User.objects.create_user(**self.user1_data)
        
        self.user2_data = {
            'username': 'user2',
            'email': 'user2@example.com',
            'password': 'password123',
            'first_name': 'User',
            'last_name': 'NumberTwo'
        }
        self.user2 = User.objects.create_user(**self.user2_data)
        self.users_list_url = '/api/users/'
        self.me_url = '/api/users/me/'
        
        # Authenticate as user1
        self.client.force_authenticate(user=self.user1)

    def test_list_users(self):
        """
        Ensure we can list users.
        """
        response = self.client.get(self.users_list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2) # Should define pagination expectations if pagination is enabled, but for now just check count
        
    def test_get_me(self):
        """
        Ensure we can see our own profile.
        """
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], self.user1.email)

    def test_update_profile(self):
        """
        Ensure we can update profile fields.
        """
        update_url = '/api/users/update_profile/'
        data = {'first_name': 'UpdatedName'}
        response = self.client.patch(update_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user1.refresh_from_db()
        self.assertEqual(self.user1.first_name, 'UpdatedName')

    def test_follow_user(self):
        """
        Ensure we can follow another user.
        """
        follow_url = f'/api/users/{self.user2.id}/follow/'
        response = self.client.post(follow_url)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Follow.objects.filter(following_user=self.user1, followed_user=self.user2).exists())

    def test_follows_self_fail(self):
        """
        Ensure we cannot follow ourselves.
        """
        follow_url = f'/api/users/{self.user1.id}/follow/'
        response = self.client.post(follow_url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unfollow_user(self):
        """
        Ensure we can unfollow a user.
        """
        Follow.objects.create(following_user=self.user1, followed_user=self.user2)
        unfollow_url = f'/api/users/{self.user2.id}/unfollow/'
        response = self.client.post(unfollow_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(Follow.objects.filter(following_user=self.user1, followed_user=self.user2).exists())

    def test_change_password(self):
        """
        Ensure we can change password with correct old password.
        """
        change_pw_url = '/api/users/change_password/'
        data = {
            'old_password': 'password123',
            'new_password': 'newpassword456'
        }
        response = self.client.post(change_pw_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify new login works
        self.client.logout()
        login_success = self.client.login(email='user1@example.com', password='newpassword456')
        self.assertTrue(login_success)

    def test_delete_account(self):
        """
        Ensure we can soft delete account with password confirmation.
        """
        delete_url = '/api/users/delete_account/'
        data = {'password': 'password123'}
        response = self.client.post(delete_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.user1.refresh_from_db()
        self.assertFalse(self.user1.is_active)
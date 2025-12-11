from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()

class AuthTests(APITestCase):
    def setUp(self):
        self.register_url = '/api/auth/registration/'
        self.login_url = '/api/auth/login/'
        self.logout_url = '/api/auth/logout/'
        self.user_data = {
            'email': 'testuser@example.com',
            'password1': 'testpassword123',
            'password2': 'testpassword123',
            'first_name': 'Test',
            'last_name': 'User',
        }

    def test_registration(self):
        """
        Ensure we can register a new user.
        """
        response = self.client.post(self.register_url, self.user_data)
        if response.status_code != status.HTTP_201_CREATED:
            print(f"Registration failed: {response.data}")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(email='testuser@example.com').exists())
        self.assertTrue('key' in response.data or 'access' in response.data) # Check for token

    def test_login(self):
        """
        Ensure we can login with registered user.
        """
        self.client.post(self.register_url, self.user_data)
        login_data = {
            'email': 'testuser@example.com',
            'password': 'testpassword123'
        }
        # Try logging in with email if configured, or username
        response = self.client.post(self.login_url, login_data)
        if response.status_code != status.HTTP_200_OK:
            print(f"Login failed: {response.data}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue('key' in response.data) # Token should be present

    def test_login_invalid_credentials(self):
        """
        Ensure login fails with invalid credentials.
        """
        login_data = {
            'email': 'wrong@example.com',
            'password': 'wrongpassword'
        }
        response = self.client.post(self.login_url, login_data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_logout(self):
        """
        Ensure we can logout.
        """
        # Register and login to get token
        response = self.client.post(self.register_url, self.user_data)
        token = response.data['key']
        
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token)
        response = self.client.post(self.logout_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

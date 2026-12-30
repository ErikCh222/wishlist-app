from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.register_url = '/api/auth/registration/'
        self.login_url = '/api/auth/login/'
        self.logout_url = '/api/auth/logout/'
        self.user_data = {
            'email': 'testuser@example.com',
            'password1': 'TestPassword123!',
            'password2': 'TestPassword123!',
            'first_name': 'Test',
            'last_name': 'User',
            'date_of_birth': '1998-06-15',
        }

    def tearDown(self):
        cache.clear()

    def test_registration(self):
        response = self.client.post(self.register_url, self.user_data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('key', response.data)

        user = User.objects.get(email='testuser@example.com')
        self.assertEqual(user.first_name, 'Test')
        self.assertEqual(user.last_name, 'User')
        self.assertEqual(str(user.date_of_birth), '1998-06-15')
        self.assertIsNone(user.username)

    def test_registration_enforces_name_max_length(self):
        payload = {
            **self.user_data,
            'email': 'toolong@example.com',
            'first_name': 'A' * 151,
        }
        response = self.client.post(self.register_url, payload)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login(self):
        self.client.post(self.register_url, self.user_data)
        response = self.client.post(
            self.login_url,
            {'email': 'testuser@example.com', 'password': 'TestPassword123!'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('key', response.data)

    def test_login_invalid_credentials(self):
        response = self.client.post(
            self.login_url,
            {'email': 'wrong@example.com', 'password': 'WrongPassword123!'},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_logout(self):
        reg_response = self.client.post(self.register_url, self.user_data)
        token = reg_response.data['key']

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        response = self.client.post(self.logout_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from rest_framework import status
from rest_framework.test import APITestCase

from api.serializers_users import UserCreateSerializer
from users.models import Follow

User = get_user_model()


class UserTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='user1@example.com',
            password='StrongPassword123!',
            first_name='Multi',
            last_name='Test',
        )
        self.user2 = User.objects.create_user(
            email='user2@example.com',
            password='StrongPassword123!',
            first_name='User',
            last_name='NumberTwo',
        )
        self.users_list_url = '/api/users/'
        self.me_url = '/api/users/me/'
        self.client.force_authenticate(user=self.user1)

    def test_custom_user_manager_and_user_create_serializer(self):
        with self.assertRaises(ValueError):
            User.objects.create_user(email='', password='StrongPassword123!')

        superuser = User.objects.create_superuser(
            email='ADMIN@Example.com',
            password='AdminStrongPassword123!',
        )
        self.assertTrue(superuser.is_staff)
        self.assertTrue(superuser.is_superuser)
        self.assertEqual(superuser.email, 'admin@example.com')

        serializer = UserCreateSerializer(
            data={
                'email': 'created@example.com',
                'password': 'StrongPassword123!',
                'first_name': 'Created',
                'last_name': 'ViaSerializer',
            }
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        created_user = serializer.save()
        self.assertTrue(created_user.check_password('StrongPassword123!'))

    def test_list_users(self):
        response = self.client.get(self.users_list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

    def test_get_me(self):
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], self.user1.email)

    def test_update_profile(self):
        response = self.client.patch(
            '/api/users/update_profile/',
            {'first_name': 'UpdatedName'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user1.refresh_from_db()
        self.assertEqual(self.user1.first_name, 'UpdatedName')

    def test_follow_user_and_db_constraints(self):
        follow_url = f'/api/users/{self.user2.id}/follow/'
        response = self.client.post(follow_url)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Follow.objects.filter(
                following_user=self.user1,
                followed_user=self.user2,
            ).exists()
        )

        # DB-level self-follow CheckConstraint enforced even on direct ORM insert
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Follow.objects.create(
                    following_user=self.user1,
                    followed_user=self.user1,
                )

    def test_follows_self_fail_via_api(self):
        follow_url = f'/api/users/{self.user1.id}/follow/'
        response = self.client.post(follow_url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_followers_endpoint_has_no_n_plus_one_queries(self):
        for idx in range(5):
            follower = User.objects.create(
                email=f'follower{idx}@example.com',
                first_name=f'F{idx}',
                last_name='User',
                profile_visibility='public',
            )
            Follow.objects.create(following_user=follower, followed_user=self.user1)

        with self.assertNumQueries(2):
            resp = self.client.get(f'/api/users/{self.user1.id}/followers/')
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            self.assertEqual(len(resp.data), 5)

    def test_unfollow_user(self):
        Follow.objects.create(following_user=self.user1, followed_user=self.user2)
        unfollow_url = f'/api/users/{self.user2.id}/unfollow/'
        response = self.client.post(unfollow_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(
            Follow.objects.filter(
                following_user=self.user1,
                followed_user=self.user2,
            ).exists()
        )

    def test_change_password(self):
        response = self.client.post(
            '/api/users/change_password/',
            {
                'old_password': 'StrongPassword123!',
                'new_password': 'NewerStrongPassword456!',
            },
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.client.logout()
        login_success = self.client.login(
            email='user1@example.com',
            password='NewerStrongPassword456!',
        )
        self.assertTrue(login_success)

    def test_delete_account(self):
        response = self.client.post(
            '/api/users/delete_account/',
            {'password': 'StrongPassword123!'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.user1.refresh_from_db()
        self.assertFalse(self.user1.is_active)

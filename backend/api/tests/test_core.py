from django.contrib import admin
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from core.models import Feedback

User = get_user_model()


class FeedbackTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='feedback@example.com',
            password='StrongPassword123!',
            first_name='Feedback',
            last_name='Author',
        )
        self.feedback_url = '/api/core/feedback/'
        self.client.force_authenticate(user=self.user)

    def test_submit_feedback_associates_authenticated_user(self):
        data = {
            'message': 'This is great!',
            'feedback_type': 'general',
        }
        response = self.client.post(self.feedback_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        feedback = Feedback.objects.get()
        self.assertEqual(feedback.user, self.user)
        self.assertEqual(feedback.message, 'This is great!')
        self.assertEqual(feedback.feedback_type, 'general')

    def test_submit_feedback_validates_required_and_max_length(self):
        missing_msg = self.client.post(self.feedback_url, {'feedback_type': 'bug'})
        self.assertEqual(missing_msg.status_code, status.HTTP_400_BAD_REQUEST)

        oversized_msg = self.client.post(
            self.feedback_url,
            {'message': 'x' * 5001, 'feedback_type': 'bug'},
        )
        self.assertEqual(oversized_msg.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unsaved_feedback_str_and_admin_registration(self):
        unsaved = Feedback(message='Pending save', feedback_type='bug')
        self.assertIn('unsaved', str(unsaved))
        self.assertIn(Feedback, admin.site._registry)

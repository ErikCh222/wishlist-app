"""
Social authentication views for Google OAuth.

This module provides a REST API endpoint for Google OAuth authentication
that exchanges an authorization code for user tokens and creates/retrieves
the user account.
"""

import requests
from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny
from allauth.socialaccount.providers.google.views import GoogleOAuth2Adapter
from allauth.socialaccount.models import SocialAccount, SocialApp, SocialLogin
from allauth.socialaccount.helpers import complete_social_login
from users.models import User


class GoogleLoginView(APIView):
    """
    Handle Google OAuth login/registration.
    
    Accepts a Google authorization code from the frontend, exchanges it for
    Google access tokens, retrieves user info, and creates or retrieves the
    user account. Returns a token for the frontend to use.
    """
    permission_classes = [AllowAny]
    throttle_scope = 'auth'
    
    def post(self, request):
        """
        Exchange Google auth code for user token.
        
        Expected payload:
        {
            "code": "google_authorization_code",
            "redirect_uri": "http://localhost:5173/auth/google/callback"
        }
        """
        code = request.data.get('code')
        redirect_uri = request.data.get('redirect_uri')
        
        if not code:
            return Response(
                {'error': 'Authorization code is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not redirect_uri:
            return Response(
                {'error': 'Redirect URI is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get Google OAuth credentials from settings
        google_client_id = settings.SOCIALACCOUNT_PROVIDERS['google']['APP']['client_id']
        google_client_secret = settings.SOCIALACCOUNT_PROVIDERS['google']['APP']['secret']
        
        if not google_client_id or not google_client_secret:
            return Response(
                {'error': 'Google OAuth not configured on server'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        try:
            # Exchange authorization code for tokens
            token_response = requests.post(
                'https://oauth2.googleapis.com/token',
                data={
                    'client_id': google_client_id,
                    'client_secret': google_client_secret,
                    'code': code,
                    'grant_type': 'authorization_code',
                    'redirect_uri': redirect_uri,
                },
                timeout=10
            )
            
            if token_response.status_code != 200:
                # Return more detailed error for debugging
                try:
                    error_data = token_response.json()
                    error_msg = error_data.get('error_description', error_data.get('error', 'Unknown error'))
                except:
                    error_msg = token_response.text
                return Response(
                    {'error': f'Failed to exchange authorization code: {error_msg}'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            token_data = token_response.json()
            access_token = token_data.get('access_token')
            
            if not access_token:
                return Response(
                    {'error': 'No access token received from Google'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get user info from Google
            user_info_response = requests.get(
                'https://www.googleapis.com/oauth2/v2/userinfo',
                headers={'Authorization': f'Bearer {access_token}'},
                timeout=10
            )
            
            if user_info_response.status_code != 200:
                return Response(
                    {'error': 'Failed to get user info from Google'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            user_info = user_info_response.json()
            email = user_info.get('email')
            google_id = user_info.get('id')
            first_name = user_info.get('given_name', '')
            last_name = user_info.get('family_name', '')
            
            if not email:
                return Response(
                    {'error': 'Email not provided by Google'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check if user exists with this Google account
            try:
                social_account = SocialAccount.objects.get(
                    provider='google',
                    uid=google_id
                )
                user = social_account.user
                is_new_user = False
            except SocialAccount.DoesNotExist:
                # Check if user exists with this email
                try:
                    user = User.objects.get(email=email)
                    is_new_user = False
                    # Link Google account to existing user
                    SocialAccount.objects.create(
                        user=user,
                        provider='google',
                        uid=google_id,
                        extra_data=user_info
                    )
                except User.DoesNotExist:
                    # Create new user
                    user = User.objects.create(
                        email=email,
                        first_name=first_name,
                        last_name=last_name,
                        username=email,  # Use email as username
                    )
                    # Set unusable password for Google-only users
                    user.set_unusable_password()
                    user.save()
                    
                    # Create social account link
                    SocialAccount.objects.create(
                        user=user,
                        provider='google',
                        uid=google_id,
                        extra_data=user_info
                    )
                    is_new_user = True
            
            # Get or create auth token
            token, _ = Token.objects.get_or_create(user=user)
            
            return Response({
                'key': token.key,
                'user': {
                    'id': str(user.id),
                    'email': user.email,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                },
                'is_new_user': is_new_user,
            })
            
        except requests.RequestException as e:
            return Response(
                {'error': f'Network error during Google authentication: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        except Exception as e:
            return Response(
                {'error': f'Authentication failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

import os
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase
from rest_framework import status
from rest_framework.test import APITestCase

from wishlist_project.settings import (
    _build_cors_origins,
    _build_csrf_trusted_origins,
    _build_database_config,
    _build_logging_config,
    _env_bool,
    _resolve_secret_key,
)


class SettingsHardeningTests(SimpleTestCase):
    def test_env_bool_case_insensitive(self):
        with patch.dict(os.environ, {
            'FLAG_TRUE': 'TRUE',
            'FLAG_ONE': '1',
            'FLAG_YES': 'YeS',
            'FLAG_FALSE': 'false',
            'FLAG_ZERO': '0',
        }, clear=False):
            self.assertTrue(_env_bool('FLAG_TRUE'))
            self.assertTrue(_env_bool('FLAG_ONE'))
            self.assertTrue(_env_bool('FLAG_YES'))
            self.assertFalse(_env_bool('FLAG_FALSE'))
            self.assertFalse(_env_bool('FLAG_ZERO'))
            self.assertFalse(_env_bool('FLAG_MISSING', default=False))

    def test_secret_key_required_in_production(self):
        with patch.dict(os.environ, {'DJANGO_SECRET_KEY': ''}, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                _resolve_secret_key(debug=False)
            fallback = _resolve_secret_key(debug=True)
            self.assertTrue(len(fallback) >= 32)

        with patch.dict(os.environ, {'DJANGO_SECRET_KEY': 'prod-secret-value'}, clear=False):
            self.assertEqual(_resolve_secret_key(debug=False), 'prod-secret-value')

    def test_database_config_sqlite_for_tests_and_strict_prod_password(self):
        with patch.dict(os.environ, {'TEST_USE_POSTGRES': 'false'}, clear=False):
            test_db = _build_database_config(debug=False, is_testing=True)
            self.assertEqual(test_db['default']['ENGINE'], 'django.db.backends.sqlite3')
            self.assertEqual(test_db['default']['NAME'], ':memory:')

        with patch.dict(os.environ, {'DB_PASSWORD': ''}, clear=False):
            with self.assertRaises(ImproperlyConfigured):
                _build_database_config(debug=False, is_testing=False)

        with patch.dict(os.environ, {'DB_PASSWORD': 'strong-db-password'}, clear=False):
            prod_db = _build_database_config(debug=False, is_testing=False)
            self.assertEqual(prod_db['default']['ENGINE'], 'django.db.backends.postgresql')
            self.assertEqual(prod_db['default']['PASSWORD'], 'strong-db-password')
            self.assertEqual(prod_db['default']['CONN_MAX_AGE'], 60)

    def test_logging_disables_sql_debug_in_production(self):
        with patch.dict(os.environ, {'DJANGO_SQL_DEBUG': 'true'}, clear=False):
            prod_logging = _build_logging_config(debug=False)
            self.assertNotIn('django.db.backends', prod_logging['loggers'])
            dev_logging = _build_logging_config(debug=True)
            self.assertIn('django.db.backends', dev_logging['loggers'])

        with patch.dict(os.environ, {}, clear=True):
            default_logging = _build_logging_config(debug=True)
            self.assertEqual(default_logging['loggers']['django']['level'], 'INFO')
            self.assertNotIn('django.db.backends', default_logging['loggers'])

    def test_cors_and_csrf_origins_gate_localhost_and_drop_dead_render_domain(self):
        with patch.dict(os.environ, {'CORS_ALLOWED_ORIGINS': '', 'CSRF_TRUSTED_ORIGINS': ''}, clear=False):
            prod_cors = _build_cors_origins(debug=False)
            self.assertIn('https://www.efli.sk', prod_cors)
            self.assertIn('https://efli.sk', prod_cors)
            self.assertNotIn('http://localhost:5173', prod_cors)
            self.assertFalse(any('onrender.com' in o for o in prod_cors))

            dev_cors = _build_cors_origins(debug=True)
            self.assertIn('http://localhost:5173', dev_cors)

            prod_csrf = _build_csrf_trusted_origins(debug=False)
            self.assertEqual(
                prod_csrf,
                ['https://efli.sk', 'https://www.efli.sk', 'https://api.efli.sk'],
            )

        self.assertNotIn('whishlist-app-uf1q.onrender.com', settings.ALLOWED_HOSTS)

    def test_django_52_storages_and_allauth_hardening(self):
        self.assertFalse(hasattr(settings, 'STATICFILES_STORAGE'))
        self.assertFalse(hasattr(settings, 'SECURE_BROWSER_XSS_FILTER'))
        self.assertEqual(
            settings.STORAGES['staticfiles']['BACKEND'],
            'whitenoise.storage.CompressedManifestStaticFilesStorage',
        )
        self.assertFalse(settings.SOCIALACCOUNT_EMAIL_AUTHENTICATION_AUTO_CONNECT)
        self.assertEqual(settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']['anon'], '600/hour')
        self.assertEqual(settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']['user'], '3000/hour')
        self.assertEqual(settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']['auth'], '20/minute')


class UrlSurfaceAndHealthCheckTests(APITestCase):
    def tearDown(self):
        cache.clear()

    def test_health_check_is_public_and_returns_ok(self):
        response = self.client.get('/api/health/', HTTP_X_FORWARDED_PROTO='https')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, {'status': 'ok'})

    def test_legacy_allauth_html_accounts_urls_are_unmounted(self):
        response = self.client.get('/accounts/login/', HTTP_X_FORWARDED_PROTO='https')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_auth_login_uses_scoped_rate_throttle(self):
        cache.clear()
        for _ in range(20):
            resp = self.client.post(
                '/api/auth/login/',
                {'email': 'nobody@example.com', 'password': 'wrongpassword123'},
                HTTP_X_FORWARDED_PROTO='https',
            )
            self.assertNotEqual(resp.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        throttled = self.client.post(
            '/api/auth/login/',
            {'email': 'nobody@example.com', 'password': 'wrongpassword123'},
            HTTP_X_FORWARDED_PROTO='https',
        )
        self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

"""
Django settings for wishlist_project.
"""

import os
import sys
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / '.env')


def _env_bool(name: str, default: bool = False) -> bool:
    """Parse a boolean environment variable case-insensitively."""
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ('true', '1', 'yes')


def _env_list(name: str) -> list[str]:
    """Parse a comma-separated environment variable into a stripped list."""
    raw = os.getenv(name, '')
    return [item.strip() for item in raw.split(',') if item.strip()]


def _resolve_secret_key(debug: bool) -> str:
    """Require DJANGO_SECRET_KEY in production; allow local dev fallback only in DEBUG."""
    secret_key = os.getenv('DJANGO_SECRET_KEY', '').strip()
    if secret_key:
        return secret_key
    if debug:
        return 'django-insecure-dev-only-local-fallback-key-do-not-use-in-prod'
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY environment variable is required when DEBUG is False.'
    )


def _resolve_mcp_internal_secret(debug: bool, is_testing: bool) -> str:
    """Require MCP_INTERNAL_SECRET in production; allow dev/test fallback otherwise."""
    secret = os.getenv('MCP_INTERNAL_SECRET', '').strip()
    if secret:
        return secret
    if debug or is_testing:
        return 'mcp-insecure-dev-only-internal-secret-do-not-use-in-prod'
    raise ImproperlyConfigured(
        'MCP_INTERNAL_SECRET environment variable is required when DEBUG is False.'
    )


def _build_database_config(debug: bool, is_testing: bool) -> dict:
    """Build DATABASES config: SQLite in-memory for tests by default, PostgreSQL otherwise."""
    if is_testing and not _env_bool('TEST_USE_POSTGRES', default=False):
        return {
            'default': {
                'ENGINE': 'django.db.backends.sqlite3',
                'NAME': ':memory:',
            }
        }

    db_password = os.getenv('DB_PASSWORD')
    if not debug and not db_password:
        raise ImproperlyConfigured(
            'DB_PASSWORD environment variable is required when DEBUG is False.'
        )

    return {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('DB_NAME', 'wishlist_db'),
            'USER': os.getenv('DB_USER', 'postgres'),
            'PASSWORD': db_password or '',
            'HOST': os.getenv('DB_HOST', 'localhost'),
            'PORT': os.getenv('DB_PORT', '5432'),
            'CONN_MAX_AGE': int(os.getenv('DB_CONN_MAX_AGE', '60')),
        }
    }


def _build_cors_origins(debug: bool) -> list[str]:
    """Return allowed CORS origins, gating localhost origins behind DEBUG unless set in env."""
    env_origins = _env_list('CORS_ALLOWED_ORIGINS')
    if env_origins:
        return env_origins

    origins = [
        'https://efli.sk',
        'https://www.efli.sk',
        'https://api.efli.sk',
    ]
    if debug:
        origins.extend([
            'http://localhost:5173',
            'http://localhost:5174',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:5174',
        ])
    return origins


def _build_csrf_trusted_origins(debug: bool) -> list[str]:
    """Return CSRF trusted origins from env or production defaults."""
    env_origins = _env_list('CSRF_TRUSTED_ORIGINS')
    if env_origins:
        return env_origins

    origins = [
        'https://efli.sk',
        'https://www.efli.sk',
        'https://api.efli.sk',
    ]
    if debug:
        origins.extend([
            'http://localhost:5173',
            'http://localhost:5174',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:5174',
            'http://localhost:8000',
            'http://127.0.0.1:8000',
        ])
    return origins


def _build_logging_config(debug: bool) -> dict:
    """Build LOGGING config without production SQL query/parameter leaks."""
    loggers = {
        'django': {
            'handlers': ['console'],
            'level': os.getenv('DJANGO_LOG_LEVEL', 'INFO'),
            'propagate': False,
        },
    }
    if debug and _env_bool('DJANGO_SQL_DEBUG', default=False):
        loggers['django.db.backends'] = {
            'handlers': ['console'],
            'level': 'DEBUG',
            'propagate': False,
        }

    return {
        'version': 1,
        'disable_existing_loggers': False,
        'handlers': {
            'console': {
                'class': 'logging.StreamHandler',
            },
        },
        'root': {
            'handlers': ['console'],
            'level': 'WARNING',
        },
        'loggers': loggers,
    }


def _build_allowed_hosts() -> list[str]:
    """Return ALLOWED_HOSTS, always preserving internal 'backend' hostname for Docker/MCP."""
    hosts = _env_list('ALLOWED_HOSTS') or [
        'efli.sk',
        'www.efli.sk',
        'api.efli.sk',
        'backend',
        'localhost',
        '127.0.0.1',
    ]
    if 'backend' not in hosts:
        hosts.append('backend')
    return hosts


DEBUG = _env_bool('DEBUG', default=False)
IS_TESTING = 'test' in sys.argv

SECRET_KEY = _resolve_secret_key(DEBUG)
MCP_INTERNAL_SECRET = _resolve_mcp_internal_secret(DEBUG, IS_TESTING)

ALLOWED_HOSTS = _build_allowed_hosts()

if not DEBUG:
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '31536000'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')


INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.sites',

    # Third-party
    'rest_framework',
    'rest_framework.authtoken',
    'corsheaders',
    'dj_rest_auth',
    'dj_rest_auth.registration',
    'allauth',
    'allauth.account',
    'allauth.socialaccount',
    'allauth.socialaccount.providers.google',

    # Local
    'users',
    'lists',
    'core',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'allauth.account.middleware.AccountMiddleware',
]

ROOT_URLCONF = 'wishlist_project.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'wishlist_project.wsgi.application'

DATABASES = _build_database_config(DEBUG, IS_TESTING)

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {
            'min_length': 8,
        },
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

DATA_UPLOAD_MAX_MEMORY_SIZE = 5242880  # 5MB
FILE_UPLOAD_MAX_MEMORY_SIZE = 10485760  # 10MB

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'staticfiles')

STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
    },
}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

AUTH_USER_MODEL = 'users.User'

FRONTEND_URL = os.getenv(
    'FRONTEND_URL',
    'http://localhost:5173' if DEBUG else 'https://www.efli.sk',
).rstrip('/')

CORS_ALLOWED_ORIGINS = _build_cors_origins(DEBUG)
CSRF_TRUSTED_ORIGINS = _build_csrf_trusted_origins(DEBUG)

DEFAULT_RENDERER_CLASSES = ['rest_framework.renderers.JSONRenderer']
if DEBUG:
    DEFAULT_RENDERER_CLASSES.append('rest_framework.renderers.BrowsableAPIRenderer')

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'api.authentication.PersonalAccessTokenAuthentication',
        'rest_framework.authentication.TokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
        'api.authentication.PersonalAccessTokenScopePermission',
    ],
    'DEFAULT_RENDERER_CLASSES': DEFAULT_RENDERER_CLASSES,
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
        'api.throttling.MCPPatMinuteThrottle',
        'api.throttling.MCPPatHourThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '600/hour',
        'user': '3000/hour',
        'auth': '20/minute',
        'dj_rest_auth': '20/minute',
        'mcp_pat_minute': os.getenv('MCP_PAT_THROTTLE_MINUTE', '30/minute'),
        'mcp_pat_hour': os.getenv('MCP_PAT_THROTTLE_HOUR', '300/hour'),
    },
}

EMAIL_BACKEND = os.getenv(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend',
)

# Allauth & dj-rest-auth
SITE_ID = 1
AUTHENTICATION_BACKENDS = [
    'django.contrib.auth.backends.ModelBackend',
    'allauth.account.auth_backends.AuthenticationBackend',
]
ACCOUNT_EMAIL_VERIFICATION = 'none'
ACCOUNT_LOGIN_METHODS = {'email'}
ACCOUNT_UNIQUE_EMAIL = True
ACCOUNT_SIGNUP_FIELDS = ['email*', 'password1*', 'password2*']

REST_AUTH = {
    'REGISTER_SERIALIZER': 'api.serializers_users.CustomRegisterSerializer',
}

SOCIALACCOUNT_PROVIDERS = {
    'google': {
        'SCOPE': ['profile', 'email'],
        'AUTH_PARAMS': {'access_type': 'online'},
        'APP': {
            'client_id': os.getenv('GOOGLE_CLIENT_ID', ''),
            'secret': os.getenv('GOOGLE_CLIENT_SECRET', ''),
            'key': '',
        },
    }
}

SOCIALACCOUNT_AUTO_SIGNUP = True
SOCIALACCOUNT_QUERY_EMAIL = True
SOCIALACCOUNT_EMAIL_AUTHENTICATION = False
SOCIALACCOUNT_EMAIL_AUTHENTICATION_AUTO_CONNECT = False

LOGGING = _build_logging_config(DEBUG)

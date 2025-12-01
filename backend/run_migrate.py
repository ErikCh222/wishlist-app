import os
import sys
import traceback
from django.core.management import execute_from_command_line

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'wishlist_project.settings')

try:
    execute_from_command_line(['manage.py', 'migrate'])
except Exception:
    with open('error_log.txt', 'w') as f:
        traceback.print_exc(file=f)

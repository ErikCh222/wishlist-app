import os
import sys
import traceback
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'wishlist_project.settings')
django.setup()

from django.core.management import execute_from_command_line

try:
    execute_from_command_line(['manage.py', 'migrate', '--verbosity', '2'])
except Exception as e:
    with open('migration_error.txt', 'w') as f:
        f.write(f"Error: {str(e)}\n\n")
        traceback.print_exc(file=f)
    print(f"Error: {str(e)}")
    traceback.print_exc()

import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Get the BASE_DIR (backend directory)
BASE_DIR = Path(__file__).resolve().parent

# Load .env file
env_path = os.path.join(BASE_DIR, '.env')
print(f"Looking for .env at: {env_path}")
print(f"File exists: {os.path.exists(env_path)}")

load_dotenv(env_path)

# Print environment variables
print("\n=== Environment Variables ===")
print(f"DB_NAME: {os.getenv('DB_NAME', 'NOT SET')}")
print(f"DB_USER: {os.getenv('DB_USER', 'NOT SET')}")
print(f"DB_PASSWORD: {'***' if os.getenv('DB_PASSWORD') else 'NOT SET'}")
print(f"DB_HOST: {os.getenv('DB_HOST', 'NOT SET')}")
print(f"DB_PORT: {os.getenv('DB_PORT', 'NOT SET')}")

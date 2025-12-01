import os
import psycopg2
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(os.path.join(BASE_DIR, '.env'))

# Get database credentials
db_name = os.getenv('DB_NAME')
db_user = os.getenv('DB_USER')
db_password = os.getenv('DB_PASSWORD')
db_host = os.getenv('DB_HOST')
db_port = os.getenv('DB_PORT')

print(f"Attempting to connect to database:")
print(f"  Host: {db_host}:{db_port}")
print(f"  Database: {db_name}")
print(f"  User: {db_user}")
print()

try:
    # Try to connect
    conn = psycopg2.connect(
        dbname=db_name,
        user=db_user,
        password=db_password,
        host=db_host,
        port=db_port
    )
    print("✓ Successfully connected to database!")
    
    # Test if we can create tables
    cursor = conn.cursor()
    
    # Check if we have CREATE privilege
    cursor.execute("""
        SELECT has_database_privilege(%s, %s, 'CREATE');
    """, (db_user, db_name))
    
    can_create = cursor.fetchone()[0]
    print(f"✓ CREATE privilege: {can_create}")
    
    # Try to create a test table
    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS test_table (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100)
            );
        """)
        conn.commit()
        print("✓ Successfully created test table!")
        
        # Drop the test table
        cursor.execute("DROP TABLE test_table;")
        conn.commit()
        print("✓ Successfully dropped test table!")
        
    except Exception as e:
        print(f"✗ Error creating table: {e}")
        conn.rollback()
    
    cursor.close()
    conn.close()
    
except psycopg2.OperationalError as e:
    print(f"✗ Connection failed: {e}")
except Exception as e:
    print(f"✗ Error: {e}")

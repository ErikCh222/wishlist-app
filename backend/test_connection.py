import requests
import sys

def check_backend():
    url = "http://localhost:8000/admin/login/"
    try:
        print(f"Attempting to connect to {url}...")
        response = requests.get(url, timeout=5)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            print("Backend is reachable!")
        else:
            print(f"Backend responded with {response.status_code}")
    except requests.exceptions.ConnectionError:
        print("Connection Error: Could not connect to backend.")
        sys.exit(1)
    except Exception as e:
        print(f"An error occurred: {e}")
        sys.exit(1)

if __name__ == "__main__":
    check_backend()

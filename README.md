# Wishlist App

A full-stack web application for creating and managing wishlists with social features.

## Tech Stack

**Backend:**
- Django 5.2
- Django REST Framework
- PostgreSQL
- django-allauth (authentication)
- dj-rest-auth (REST API auth)

**Frontend:**
- React 18 (Vite)
- Tailwind CSS v3
- React Router
- Axios

## Features

- ✅ User authentication (email/password)
- ✅ Token-based API authentication
- 🔄 Google OAuth SSO (in configuration)
- ✅ Create and manage wishlists
- ✅ Add items to lists
- ✅ Collaborative lists (owner/editor/viewer roles)
- ✅ Follow other users
- ✅ Mark items as "taken"
- ✅ Soft delete (archive lists and items)

## Authentication Architecture

This app uses a modern token-based authentication system:

### Backend Components
- **django-allauth**: Handles local and social authentication
- **dj-rest-auth**: Provides REST API endpoints for authentication
- **Django REST Framework**: Token authentication and API framework

### How It Works
1. User registers or logs in via `/api/auth/login/`
2. Backend validates credentials and returns an authentication token
3. Frontend stores token in localStorage
4. All API requests include: `Authorization: Token <token>`
5. Backend validates token and authorizes requests

### Endpoints
- `POST /api/auth/registration/` - Register new user
- `POST /api/auth/login/` - Login (returns token)
- `POST /api/auth/logout/` - Logout
- `GET /api/users/me/` - Get current user profile

## Project Structure

```
whislistApp-AntiGravity/
├── backend/
│   ├── users/              # User model and Follow relationships
│   ├── lists/              # Lists, items, collaborators models
│   ├── core/               # Shared utilities
│   ├── api/                # DRF serializers, views, URLs
│   ├── wishlist_project/   # Django settings
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── pages/         # React page components
│   │   ├── services/      # API service layer (axios)
│   │   ├── context/       # AuthContext
│   │   └── App.jsx
│   ├── package.json
│   └── tailwind.config.js
│
└── ER-diagram.dbml        # Database schema
```

## Setup Instructions

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 14+

### Backend Setup

1. **Create PostgreSQL Database:**
   ```sql
   CREATE DATABASE wishlist_db;
   CREATE USER wishlist_db_user WITH PASSWORD 'your_password';
   GRANT ALL PRIVILEGES ON DATABASE wishlist_db TO wishlist_db_user;
   
   \c wishlist_db
   GRANT USAGE, CREATE ON SCHEMA public TO wishlist_db_user;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO wishlist_db_user;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO wishlist_db_user;
   ```

2. **Configure Environment:**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your database credentials
   ```

3. **Install Dependencies:**
   ```bash
   python -m venv venv
   .\venv\Scripts\activate  # Windows
   # source venv/bin/activate  # Mac/Linux
   pip install -r requirements.txt
   ```

4. **Run Migrations:**
   ```bash
   python manage.py migrate
   ```

5. **Create Superuser:**
   ```bash
   python manage.py createsuperuser --username admin --email admin@example.com
   ```

6. **Run Server:**
   ```bash
   python manage.py runserver
   ```
   Backend runs at: http://localhost:8000

### Frontend Setup

1. **Install Dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Run Development Server:**
   ```bash
   npm run dev
   ```
   Frontend runs at: http://localhost:5173 (or 5174)

## Environment Variables

### Backend (.env)
```env
DJANGO_SECRET_KEY=your-secret-key-here
DB_NAME=wishlist_db
DB_USER=wishlist_db_user
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=5432
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

## API Documentation

### Authentication
- `POST /api/auth/registration/` - Register user
  ```json
  {
    "username": "user123",
    "email": "user@example.com",
    "password1": "securepass123",
    "password2": "securepass123",
    "first_name": "John",
    "last_name": "Doe"
  }
  ```
- `POST /api/auth/login/` - Login
  ```json
  { "email": "user@example.com", "password": "securepass123" }
  ```
  Returns: `{ "key": "auth-token-here" }`

### Lists
- `GET /api/lists/` - Get all accessible lists
- `POST /api/lists/` - Create new list
  ```json
  {
    "title": "Birthday Wishlist",
    "description": "Things I want for my birthday",
    "visibility": "public"
  }
  ```
- `GET /api/lists/{id}/` - Get list details
- `POST /api/lists/{id}/add_item/` - Add item to list
- `POST /api/lists/{id}/add_collaborator/` - Add collaborator

### Users
- `GET /api/users/me/` - Current user profile
- `POST /api/users/{id}/follow/` - Follow user
- `POST /api/users/{id}/unfollow/` - Unfollow user

## Google OAuth Setup (Optional)

1. **Create OAuth Credentials:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create project → Enable "Google+ API"
   - Create OAuth 2.0 Client ID
   - Add authorized origins: `http://localhost:8000`, `http://localhost:5173`
   - Add redirect URI: `http://localhost:8000/accounts/google/login/callback/`

2. **Configure Django:**
   - Add Client ID and Secret to `.env`
   - Go to Django Admin → Social Applications
   - Add new application with Google credentials

3. **Frontend:**
   - Add Google sign-in button that redirects to `/accounts/google/login/`


### 📋 TODO

- Fixnuť zobrazenie rezervovanych položiek
- Položiek -> po/vložky
- fixnúť dátum narodenia pri registrácii
- pri zdieľaní linku skúsiť pozrieť náhľadový obrázok
- fixnúť názov "frontend" pri načítavaní stánky
- pri zdieľaní premenovať Spoluprovníkov napr. na "Zdieľať s" alebo pod.
- improve speed of clicking on items (dont wait for backend)
poriešiť user name - aby zmizli z kódu
zdieľanie, keď bude viac užívateľov s tým istým menom

- API LOADING PERFORMANCE

- Create test suite 

- Investigate how refferal link works 
- Legal shit? 
-- add some generic GDPR ask at the beggining? - doesn't do anything 
- footer (copyright, contact, etc.) 

- Improve UI -  color consistency on other pages - color scheme 
- Google OAuth integration

- item ordering (drag and drop) 
- save user prefered language into database

- emailing - account confirmation? todo...
- hover over user - show user information 
- support profile picture? 


- Contribution feature (users can contribute to the wishlist item) 
- votable lists ? (show feature request list)
- Rework Authentication mechanism - change to JWT. - or just use session expiration
- People page - find and add friends (import from somewhere) 
- List item link inforamtion gathering (photo, price, etc.) (MAYBE later now it is quite shit) - adding photo (show just smaller icon - and detials on item)


 
## Database Schema

See `ER-diagram.dbml` for complete schema.

## Development

**Run Tests:**
```bash
cd backend
python manage.py test
```

**Access Django Admin:**
- URL: http://localhost:8000/admin
- User: admin / admin123

**API Browsable Interface:**
- URL: http://localhost:8000/api/

## Troubleshooting

**Database Connection:**
- Ensure PostgreSQL is running
- Check credentials in `.env`
- Verify user has schema permissions

**Token Not Working:**
- Check `Authorization` header format: `Token <your-token>`
- Verify token exists in database: `authtoken_token` table

## License

MIT

## Contributors

Erik - Initial development

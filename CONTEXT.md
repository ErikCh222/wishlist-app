# Wishlist App - Context Documentation

## Project Overview
Full-stack wishlist management app with social features. Users can create wishlists, share them, collaborate, and follow other users.

## Tech Stack
- **Backend**: Django 5.2, DRF, PostgreSQL, django-allauth, dj-rest-auth
- **Frontend**: React (Vite), Tailwind CSS v3, React Router, Axios
- **Auth**: Token Authentication (local email/password + Google OAuth)

## Project Structure
```
whislistApp-AntiGravity/
├── backend/
│   ├── users/              # User management, auth, Follow model
│   ├── lists/              # Wishlists, items, collaborators
│   ├── core/               # Shared utilities
│   ├── api/                # DRF serializers, views, URLs
│   └── wishlist_project/   # Django settings
├── frontend/src/
│   ├── pages/              # LandingPage, Login, Signup, Dashboard, ListDetail, Profile
│   ├── components/         # Reusable UI components
│   ├── services/           # API service (api.js)
│   └── context/            # AuthContext for global auth state
└── ER-diagram.dbml         # Database schema
```

## Authentication Architecture

### Backend Stack
- **django-allauth**: Local + social authentication, email verification
- **dj-rest-auth**: REST API endpoints for allauth (`/api/auth/login/`, `/api/auth/registration/`)
- **Django REST Framework**: Token authentication, API framework
- **CORS Headers**: Allow frontend (localhost:5173, 5174) to access API

### Frontend Stack
- **Axios**: HTTP client with token interceptor
- **AuthContext**: React context for global auth state
- **localStorage**: Stores auth tokens (`authToken`)

### Login Flow
1. User submits email/password on Login page
2. Frontend: `POST /api/auth/login/` with credentials
3. Backend: Django Allauth validates, creates token
4. Response: `{ "key": "token123..." }`
5. Frontend: Store token in localStorage, fetch user data
6. All API requests include: `Authorization: Token token123...`

## Database Schema (Implemented)

### Core Tables
- **users**: UUID pk, email, first_name, last_name, date_of_birth, profile_visibility
- **follows**: following_user_id, followed_user_id, created_at
- **lists**: title, description, created_by, visibility, item_taken_visibility
- **list_items**: content, is_completed, position, created_by, taken_by
- **list_collaborators**: list_id, user_id, role (owner/editor/viewer)
- **archived_lists**: Soft-deleted lists for recovery
- **archived_list_items**: Soft-deleted items

### Auth Tables (Django Allauth)
- **authtoken_token**: REST Framework tokens
- **account_emailaddress**: Email verification
- **socialaccount_socialaccount**: OAuth accounts (Google, etc.)
- **socialaccount_socialtoken**: OAuth access/refresh tokens

## Current Status

### ✅ Completed
- Django models with UUID User, Follow, List, ListItem, Collaborators
- PostgreSQL database with all migrations applied
- Django admin for all models
- DRF API endpoints: `/api/users/`, `/api/lists/`, `/api/items/`
- Custom actions: follow/unfollow, take/untake items, add collaborators
- React frontend with routing and Tailwind CSS
- Authentication: email/password login and registration working
- API service layer with axios and token interceptor
- AuthContext for global authentication state
- CORS configured for localhost:5173 and :5174

### 🔄 In Progress
- Google OAuth SSO configuration
- Dashboard list loading (API permission issue)

### ⏳ Next Steps
1. Configure Google OAuth (get credentials, add to Django admin)
2. Fix Dashboard API permissions for list fetching
3. Implement Create List functionality
4. Implement List Detail page with items
5. Add Profile page functionality

## Key Configuration

### Backend (.env)
```
DB_NAME=wishlist_db
DB_USER=wishlist_db_user
DB_PASSWORD=***
DB_HOST=localhost
DB_PORT=5432
DJANGO_SECRET_KEY=***
GOOGLE_CLIENT_ID=(to be configured)
GOOGLE_CLIENT_SECRET=(to be configured)
```

### Settings Highlights
- `AUTH_USER_MODEL = 'users.User'`
- CORS: localhost:5173, localhost:5174
- REST Framework: Token + Session auth
- Allauth: Email authentication, Google provider

### Frontend
- Dev server: `http://localhost:5174`
- API base: `http://localhost:8000/api`
- Tailwind CSS v3 configured

## Running the App

**Backend:**
```bash
cd backend
.\venv\Scripts\activate
python manage.py runserver  # http://localhost:8000
```

**Frontend:**
```bash
cd frontend
npm run dev  # http://localhost:5173 or 5174
```

**Admin Panel:**
- URL: http://localhost:8000/admin/
- User: admin / admin123

## API Endpoints

### Authentication
- `POST /api/auth/login/` - Login (returns token)
- `POST /api/auth/registration/` - Register new user
- `POST /api/auth/logout/` - Logout
- `GET /api/users/me/` - Current user profile

### Users
- `GET /api/users/` - List users
- `POST /api/users/{id}/follow/` - Follow user
- `POST /api/users/{id}/unfollow/` - Unfollow user

### Lists
- `GET /api/lists/` - Get accessible lists
- `POST /api/lists/` - Create list
- `GET /api/lists/{id}/` - Get list details
- `POST /api/lists/{id}/add_item/` - Add item to list
- `POST /api/lists/{id}/add_collaborator/` - Add collaborator

### Items
- `POST /api/items/{id}/take/` - Mark item as taken
- `POST /api/items/{id}/untake/` - Unmark item

## Google SSO Setup (TODO)

1. Create OAuth credentials in Google Cloud Console
2. Add Client ID/Secret to `.env`
3. Run migrations if needed
4. Add Social Application in Django Admin
5. Add Google login button to frontend

## Notes
- Signup/Login working with token authentication
- Dashboard needs permission fix for list loading
- Google OAuth ready to configure (allauth provider installed)
- All serializers and ViewSets implemented

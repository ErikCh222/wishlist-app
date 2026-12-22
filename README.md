# efli

**efli** (`wishlist-app`) is a full-stack collaborative wishlist platform designed for organizing gift lists, sharing them via revocable secret links, and reserving items without spoiling surprises.

## Key Features

- **Wishlists & Items**: Create private or public wishlists with rich item descriptions, validated external `http://` / `https://` product URLs (up to 2,000 characters), completion state, and emoji icons.
- **Drag-and-Drop Reordering**: Sort items interactively via `@dnd-kit`; item positions are persisted atomically on the backend (`POST /api/lists/{id}/reorder_items/`) with automatic client-side rollback on failure.
- **Atomic Item Reservations & Surprise Mode**:
  - Claim (`POST /api/items/{id}/take/`) and release (`POST /api/items/{id}/untake/`) items inside database transactions using row-level `SELECT ... FOR UPDATE` locks, returning `409 Conflict` on concurrent reservation attempts.
  - Toggle `item_taken_visibility` per list: when disabled (*surprise mode*), the list owner sees all items as unreserved while collaborators see whether an item is taken (`is_taken`) without exposing who reserved it (except to the reserver themselves).
- **Role-Based Collaboration**: Invite collaborators by email or user ID with `owner`, `editor`, or `viewer` roles. Owners control visibility, sharing, surprise mode, and deletion; editors manage list metadata and items; viewers browse and reserve items.
- **Token-Gated Share Links**: Enable share links (`/join/<uuid>`) backed by `share_token` and `share_link_enabled`. Unauthenticated visitors can preview a shared list via `?share_token=<uuid>` / `X-Share-Token`, signing in on a shared list automatically joins them as a `viewer`, and owners can invalidate active links at any time via `POST /api/lists/{id}/rotate_share_token/`.
- **Authentication**:
  - Email and password registration/login via `dj-rest-auth` and `django-allauth` using DRF token authentication (`Authorization: Token <key>`), with automatic token rotation on password change.
  - Hardened Google OAuth 2.0 Authorization Code flow with PKCE (`S256` `code_challenge` / `code_verifier`) and single-use `sessionStorage` `state` validation.
- **Profiles, Social Graph & Stats**: Manage profile details, visibility, password changes, account deletion/anonymization (supporting both password verification and OAuth-only account confirmation), directional user follows (`follow` / `unfollow` with self-follow database check constraints), and aggregated activity metrics (`GET /api/users/me/stats/`).
- **In-App Feedback**: Authenticated users can submit categorized bug reports, feature requests, and general feedback (`POST /api/core/feedback/`).
- **Internationalization & Theming**: Bundled translations for English (`en`), Slovak (`sk`), and Czech (`cs`) with domain/browser language detection and persistent dark mode.

## Architecture

```mermaid
flowchart LR
    Browser["React 19 SPA (Vite + Tailwind CSS)"]
    Caddy["Caddy 2.9 (TLS, HSTS, zstd/gzip)"]
    Django["Django 5.2 + DRF (Gunicorn WSGI)"]
    Postgres[("PostgreSQL 16")]
    Google["Google OAuth 2.0 (Token + UserInfo APIs)"]

    Browser -- "HTTPS JSON API (Token / share_token)" --> Caddy
    Caddy -- "reverse_proxy :8000" --> Django
    Django --> Postgres
    Browser -- "Auth Code + PKCE S256 + state" --> Google
    Django -- "Code + code_verifier exchange" --> Google
```

### Security Highlights

- **PKCE + Anti-CSRF OAuth**: The SPA generates a high-entropy `state` and PKCE `code_verifier` in `sessionStorage` (10-minute TTL, single-use) and validates `state` on `/auth/google/callback` before posting `code`, `redirect_uri`, and `code_verifier` to `/api/auth/google/`. The backend enforces a strict `redirect_uri` allowlist derived from `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL`, requires `verified_email` from Google, and resolves accounts atomically (`SELECT ... FOR UPDATE`), invalidating unverified pre-registered local passwords and tokens on first Google link to prevent pre-hijack account takeover.
- **Concurrency-Safe Mutations**: Item reservation (`take`/`untake`), bulk item reordering, collaborator linking, password rotation, and OAuth account resolution run inside `transaction.atomic()` blocks with row-level locks.
- **Privacy-Preserving Access Control**: Unauthorized requests to private lists return `404 Not Found` rather than `403 Forbidden` to prevent resource enumeration. Public serializers expose only `id`, `first_name`, and `last_name` (never `email` or `date_of_birth`), hide `share_token` from non-owners/non-editors, and mask `taken_by` according to `item_taken_visibility`.
- **Defense-in-Depth URL & Storage Hardening**: Both backend (`URLValidator(schemes=['http', 'https'])`) and frontend (`getSafeExternalUrl`) enforce `http:` / `https:` schemes on item links before persistence and before rendering `<a href>`. Web Storage access is wrapped in defensive helpers that reject malformed tokens and survive restricted browser storage contexts.
- **Rate Limiting**: DRF throttling enforces `600/hour` anonymous, `3000/hour` authenticated, and `20/minute` scoped limits on authentication endpoints (`login`, `registration`, `auth/google`), paired with visibility-aware adaptive polling (`AbortController`, `document.hidden` pause, terminal-status halt) on the frontend.
- **Transport & Container Hardening**: Production runs behind Caddy 2.9 with automatic TLS, `Strict-Transport-Security` (`max-age=31536000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a 10 MB request body cap (mirrored by security headers in `frontend/vercel.json`). The backend container runs as a non-root system user with `SECURE_SSL_REDIRECT` and secure cookies.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12, Django 5.2, Django REST Framework 3.16, `dj-rest-auth` 7, `django-allauth` 65, `django-cors-headers`, WhiteNoise, Gunicorn 23, `psycopg2-binary` |
| **Database** | PostgreSQL 16 (UUIDv4 primary keys on `users`, BigInt primary keys on relational tables; in-memory SQLite supported automatically for hermetic test runs) |
| **Frontend** | React 19, Vite 7, React Router 7, Tailwind CSS 3, Axios, `@dnd-kit` (`core`, `sortable`, `utilities`), `i18next` + `react-i18next`, `emoji-picker-react` |
| **Infrastructure & CI/CD** | Docker & Docker Compose, Caddy 2.9 reverse proxy, GitHub Actions (backend test + frontend lint/build gates, multi-arch GHCR builds, automated OCI deployment), Vercel SPA hosting |

## Local Development

### Prerequisites

- Python 3.12+
- Node.js 20+ and npm
- PostgreSQL 16 (or Docker Desktop for running the database and API in containers)

### 1. Backend Setup (Virtual Environment)

```bash
cd backend
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
# macOS / Linux
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` to match your local PostgreSQL instance (see `backend/.env.example` for all documented variables: `DJANGO_SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`). Run migrations and start the API server:

```bash
python manage.py migrate
python manage.py runserver
```

The API will be available at `http://localhost:8000/api/` (health check: `http://localhost:8000/api/health/`).

### 2. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

`frontend/.env` configures `VITE_API_URL` (default `http://localhost:8000/api`) and `VITE_GOOGLE_CLIENT_ID` (must match `GOOGLE_CLIENT_ID` on the backend when testing Google OAuth). Vite serves the SPA at `http://localhost:5173`.

### 3. Docker Compose (PostgreSQL 16 + Backend)

To spin up PostgreSQL 16 and the Django API with automatic migrations and health checks:

```bash
docker compose up --build
```

`docker-compose.yml` exposes PostgreSQL on `localhost:5432` and the Django development server on `http://localhost:8000`. Run the frontend alongside it via `npm run dev` in `frontend/`.

### Production Deployment (`docker-compose.prod.yml`)

Production runs Caddy 2.9 (`Caddyfile`) in front of the Gunicorn backend image (`ghcr.io/erikch222/wishlist-app-backend:<tag>`), connected to an external/managed PostgreSQL database:

```bash
export IMAGE_TAG=latest
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml run --rm backend python manage.py migrate --noinput
docker compose -f docker-compose.prod.yml up -d --remove-orphans
```

Required production environment variables: `DJANGO_SECRET_KEY`, `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (optional overrides: `DOMAIN`, `DB_PORT`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`). On push or pull request targeting `main`/`master`, `.github/workflows/docker-publish.yml` runs backend checks/tests and frontend lint/build gates before publishing a multi-arch image to GHCR and deploying to OCI.

## API Overview

All endpoints are prefixed with `/api/`. Protected routes accept `Authorization: Token <key>`. Shared list routes additionally accept `?share_token=<uuid>` (or `X-Share-Token: <uuid>`).

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health/` | Public | Liveness check (`{"status": "ok"}`) |
| `POST` | `/api/auth/registration/` | Public (throttled) | Register with email and password; returns auth token |
| `POST` | `/api/auth/login/` | Public (throttled) | Email/password login; returns auth token |
| `POST` | `/api/auth/logout/` | Token | Revoke current auth token |
| `POST` | `/api/auth/google/` | Public (throttled) | Exchange Google OAuth `code` (+ `redirect_uri`, `code_verifier`) for auth token |
| `GET` | `/api/users/` | Token | List visible active users (public profiles and shared collaborators) |
| `GET` | `/api/users/{uuid}/` | Token | Retrieve a visible user profile |
| `GET` | `/api/users/me/` | Token | Retrieve authenticated user profile (includes `has_usable_password`) |
| `GET` | `/api/users/me/stats/` | Token | Counts of `lists_created`, `items_reserved`, and `collaborations` |
| `PATCH` | `/api/users/update_profile/` | Token | Update profile fields and `profile_visibility` |
| `POST` | `/api/users/change_password/` | Token | Validate & change password, rotating and returning a new token `key` |
| `POST` | `/api/users/delete_account/` | Token | Deactivate & anonymize account (`password` or OAuth `confirm: true`), revoking tokens |
| `POST` | `/api/users/{uuid}/follow/` | Token | Follow a user |
| `POST` | `/api/users/{uuid}/unfollow/` | Token | Unfollow a user |
| `GET` | `/api/users/{uuid}/followers/` | Token | List a visible user's followers |
| `GET` | `/api/users/{uuid}/following/` | Token | List accounts a visible user follows |
| `GET, POST` | `/api/lists/` | Public read / Token write | List accessible wishlists or create a new wishlist |
| `GET, PUT, PATCH, DELETE` | `/api/lists/{id}/` | Public or Share Token read / Role write | Retrieve, update (owner/editor), or delete (owner) a wishlist |
| `POST` | `/api/lists/join_via_link/` | Public / Token | Preview a token-shared list, or join as `viewer` when authenticated |
| `POST` | `/api/lists/{id}/rotate_share_token/` | Owner | Generate a new `share_token`, invalidating previous links |
| `POST` | `/api/lists/{id}/add_item/` | Owner / Editor | Append a new item to the wishlist |
| `POST` | `/api/lists/{id}/reorder_items/` | Owner / Editor | Atomically update item `position` ordering |
| `POST` | `/api/lists/{id}/add_collaborator/` | Owner | Add or update a collaborator by `user_identifier` (email) or `user_id` |
| `POST` | `/api/lists/{id}/remove_collaborator/` | Owner | Remove a collaborator from the wishlist |
| `GET, POST` | `/api/items/` | Public or Share Token read / Role write | List accessible items (supports `?list=<id>` and `?taken_by=me`) or create an item |
| `GET, PUT, PATCH, DELETE` | `/api/items/{id}/` | Public or Share Token read / Owner or Editor write | Retrieve, update, or delete a wishlist item |
| `POST` | `/api/items/{id}/take/` | Token (list access) | Atomically reserve an item (`409 Conflict` if already reserved) |
| `POST` | `/api/items/{id}/untake/` | Reserver / List Owner | Release a reservation on an item |
| `POST` | `/api/core/feedback/` | Token | Submit categorized feedback (`bug`, `feature`, `general`) |

## Testing & Verification

### Backend

Run Django system checks and the 61-test backend suite (configuration & deployment guards, authentication, Google OAuth + PKCE, list visibility, IDOR/access permissions, reservations, sharing, N+1 query bounds, and user lifecycle). `python manage.py test` defaults to a hermetic in-memory SQLite database automatically; set `TEST_USE_POSTGRES=true` to run against a configured PostgreSQL instance:

```bash
cd backend
python manage.py check
python manage.py test --verbosity=2
```

### Frontend

```bash
cd frontend
npm run lint
npm test
npm run build
```

## Project Structure

```text
wishlist-app/
├── .github/workflows/
│   └── docker-publish.yml      # CI test/lint/build gates, multi-arch GHCR build, OCI deploy
├── backend/
│   ├── api/                    # DRF viewsets, serializers, permissions, OAuth, test suite
│   ├── core/                   # Health check & user feedback app
│   ├── lists/                  # List, ListItem, and ListCollaborator models & migrations
│   ├── users/                  # Custom UUID User and Follow models & migrations
│   ├── wishlist_project/       # Django settings, root URL routing, WSGI/ASGI
│   ├── .env.example            # Backend environment variable template
│   ├── Dockerfile              # Hardened non-root Python 3.12 + Gunicorn production image
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── public/                 # Static brand icons, PWA manifest, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/         # Accessible modals/drawer, list subcomponents, ErrorBoundary, UI kit
│   │   ├── context/            # Memoized AuthContext provider
│   │   ├── hooks/              # Visibility-aware useAdaptivePolling hook
│   │   ├── locales/            # Bundled i18n translations (en.json, sk.json, cs.json)
│   │   ├── pages/              # Landing, Dashboard, ListDetail, JoinList, Profile, GoogleCallback, NotFound
│   │   ├── services/           # Configured Axios API client & endpoint wrappers
│   │   ├── styles/             # Theme component presets
│   │   ├── utils/              # PKCE/OAuth helpers, safe storage, URL validation, error formatting & unit tests
│   │   ├── App.jsx             # Route definitions & ErrorBoundary root
│   │   └── i18n.js             # i18next configuration
│   ├── .env.example            # Frontend environment variable template
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json             # Security headers & SPA rewrite rules
│   └── vite.config.js
├── Caddyfile                   # Reverse proxy TLS & security headers configuration
├── docker-compose.yml          # Local development stack (PostgreSQL 16 + Django)
├── docker-compose.prod.yml     # Production stack (Caddy 2.9 + Gunicorn backend)
├── ER-diagram.dbml             # Database schema in DBML format
├── LICENSE                     # MIT License
└── README.md
```

## Database Schema

The full entity-relationship definition is maintained in [`ER-diagram.dbml`](./ER-diagram.dbml) (compatible with [dbdiagram.io](https://dbdiagram.io)) and mirrors the Django models in `backend/users/models.py`, `backend/lists/models.py`, and `backend/core/models.py`.

## License

Released under the [MIT License](./LICENSE). Copyright (c) 2025-2026 efli contributors.

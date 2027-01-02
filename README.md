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
- **Hosted MCP Server (AI Agents)**: Connect AI agents via Streamable HTTP at `/mcp` (`https://api.efli.sk/mcp`) using MCP-only Personal Access Tokens (`efli_pat_*`) with 3 permission tiers (**Read-only** = 7 tools, **Read + Write** = 21 tools, **Full** = 25 tools) and dynamic `tools/list` filtering that hides unauthorized tools. Includes 25 tiered tools, 5 `efli://` resources (including `efli://docs/guide`), 3 prompts, atomic 200-item bulk item endpoints (`bulk_add_items`, `bulk_update`, `bulk_delete`), two-layer rate limiting (`30/min` and `300/hr` per PAT; `15/min` per IP for invalid/unauthenticated attempts), and a Profile PAT manager (`X / 5` active tokens) with a tabbed Setup Guide modal.
- **In-App Feedback**: Authenticated users can submit categorized bug reports, feature requests, and general feedback (`POST /api/core/feedback/`).
- **Internationalization & Theming**: Bundled translations for English (`en`), Slovak (`sk`), and Czech (`cs`) with domain/browser language detection and persistent dark mode.

## Architecture

```mermaid
flowchart LR
    Browser["React 19 SPA (Vite + Tailwind CSS)"]
    Agent["AI Agent / MCP Client"]
    Caddy["Caddy 2.9 (TLS, HSTS, strips X-MCP-Internal-Secret)"]
    MCP["FastMCP Server (Uvicorn ASGI :8001)"]
    Django["Django 5.2 + DRF (Gunicorn WSGI :8000)"]
    Postgres[("PostgreSQL 16")]
    Google["Google OAuth 2.0 (Token + UserInfo APIs)"]

    Browser -- "HTTPS JSON API (Token / share_token)" --> Caddy
    Agent -- "HTTPS Streamable HTTP /mcp (Bearer efli_pat_*)" --> Caddy
    Caddy -- "/mcp* (flush_interval -1)" --> MCP
    Caddy -- "zstd/gzip reverse_proxy :8000" --> Django
    MCP -- "PAT + X-MCP-Internal-Secret" --> Django
    Django --> Postgres
    Browser -- "Auth Code + PKCE S256 + state" --> Google
    Django -- "Code + code_verifier exchange" --> Google
```

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12, Django 5.2, Django REST Framework 3.18, `dj-rest-auth` 7, `django-allauth` 65, `django-cors-headers`, WhiteNoise, Gunicorn 27, `psycopg2-binary` |
| **MCP Server** | Python 3.12, `fastmcp` (Streamable HTTP), Uvicorn (ASGI), `httpx`, Pydantic v2, `pytest` + `respx` |
| **Database** | PostgreSQL 16 (managed on Supabase in production; UUIDv4 primary keys on `users` and `personal_access_tokens`, BigInt primary keys on relational tables; in-memory SQLite supported automatically for hermetic test runs) |
| **Frontend** | React 19, Vite 7, React Router 7, Tailwind CSS 3, Axios, `@dnd-kit` (`core`, `sortable`, `utilities`), `i18next` + `react-i18next`, `emoji-picker-react` |
| **Infrastructure & CI/CD** | Vercel (frontend hosting), Supabase (managed PostgreSQL), Oracle Cloud Infrastructure (OCI) free-tier VM running Docker & Docker Compose with Caddy 2.9 reverse proxy, GitHub Actions (backend test, MCP `pytest`, and frontend lint/test/build gates; multi-arch GHCR builds for backend and MCP; automated OCI deployment) |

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

### 3. MCP Server Setup (Direct Python)

To run the hosted MCP server directly against a local Django backend (`http://localhost:8000/api`):

```bash
cd mcp_server
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -e ".[dev]"
```

Set matching `MCP_INTERNAL_SECRET` values on both the backend and MCP server, then start Uvicorn on port `8001`:

```bash
# Windows (PowerShell)
$env:EFLI_API_BASE_URL="http://localhost:8000/api"
$env:EFLI_INTERNAL_HOST_HEADER="localhost"
$env:MCP_INTERNAL_SECRET="dev-only-mcp-internal-secret-change-me"
python -m efli_mcp
```

The Streamable HTTP MCP endpoint is served at `http://localhost:8001/mcp` (health check: `http://localhost:8001/health`).

### 4. Docker Compose (PostgreSQL 16 + Backend + MCP Server)

To spin up PostgreSQL 16, the Django API, and the FastMCP server together with automatic migrations and health checks:

```bash
docker compose up --build
```

`docker-compose.yml` exposes PostgreSQL on `localhost:5432`, the Django development server on `http://localhost:8000`, and the MCP server on `http://localhost:8001/mcp`. Run the frontend alongside it via `npm run dev` in `frontend/`.

## MCP Setup Guide

Connect **Claude Desktop / Claude Code**, **Cursor**, **Antigravity**, or any Streamable HTTP MCP client directly to efli:

1. **Create a Personal Access Token (PAT)**: Sign in to the efli web app, open **Profile → AI Agents (MCP)**, choose a name, permission tier (`Read-only`, `Read + Write`, or `Full`), and expiry (`30 days`, `90 days`, `1 year`, or `Never`), then copy the `efli_pat_...` token (shown once; up to 5 active tokens per account).
2. **Configure your MCP client**: Open the **Setup Guide** modal in Profile for ready-to-paste snippets for **Claude Desktop / Claude Code**, **Cursor**, **Antigravity**, and **Generic Streamable HTTP JSON**:

```json
{
  "mcpServers": {
    "efli": {
      "type": "streamable-http",
      "url": "https://api.efli.sk/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_EFLI_PAT>"
      }
    }
  }
}
```

- **Local development URL**: Replace `https://api.efli.sk/mcp` with `http://localhost:8001/mcp` when running locally via Docker Compose or `python -m efli_mcp`.
- **Capabilities & Guardrails**: Agents only see tools permitted by the PAT tier (`read`: 7, `write`: 21, `delete`: 25), respect Surprise Mode (`item_taken_visibility=false`), and are rate-limited to **30 req/min** and **300 req/hr** per PAT (prefer `add_items_bulk`, `update_items_bulk`, and `delete_items_bulk` for up to 200 items per call). Account deletion, password changes, share-token rotation, logout, and PAT management remain strictly web-only.

## Deployment Setup

The production environment runs across three free-tier services:

- **Frontend:** Deployed on **Vercel** (free plan) using `frontend/vercel.json` for SPA routing and response headers.
- **Database:** Managed PostgreSQL hosted on **Supabase** (free tier).
- **Backend & MCP Server:** Deployed as **Docker container images** (`ghcr.io/erikch222/wishlist-app-backend:<tag>` and `ghcr.io/erikch222/wishlist-app-mcp:<tag>`) behind a **Caddy 2.9** reverse proxy (`Caddyfile`) on an **Oracle Cloud Infrastructure (OCI) free-tier VM** via `docker-compose.prod.yml`. Caddy strips `X-MCP-Internal-Secret` on all public requests and proxies `/mcp*` to `mcp:8001` (`flush_interval -1`) and all other routes to `backend:8000` (`encode zstd gzip`).

```bash
export IMAGE_TAG=latest
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml run --rm backend python manage.py migrate --noinput
docker compose -f docker-compose.prod.yml up -d --remove-orphans
```

Required production environment variables: `DJANGO_SECRET_KEY`, `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `MCP_INTERNAL_SECRET` (shared secret between `backend` and `mcp`, fail-closed if unset; optional overrides: `DOMAIN`, `DB_PORT`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MCP_RATE_LIMIT_PER_MIN`, `MCP_RATE_LIMIT_PER_HOUR`, `MCP_INVALID_IP_RATE_LIMIT_PER_MIN`, `MCP_PAT_THROTTLE_MINUTE`, `MCP_PAT_THROTTLE_HOUR`, `MCP_MAX_REQUEST_BODY_BYTES`, `MCP_CORS_ALLOWED_ORIGINS`). On push or pull request targeting `main`/`master`, `.github/workflows/docker-publish.yml` runs backend checks/tests, MCP `pytest` tests, and frontend lint/test/build gates before publishing multi-arch backend and MCP images to GHCR and deploying to OCI.

## API Overview

All endpoints are prefixed with `/api/`. Protected routes accept `Authorization: Token <key>`. Shared list routes additionally accept `?share_token=<uuid>` (or `X-Share-Token: <uuid>`).

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health/` | Public | Liveness check (`{"status": "ok"}`) |
| `GET` | `/api/mcp/whoami/` | PAT + `X-MCP-Internal-Secret` | Introspect active PAT identity, tier, and expiry for the MCP server |
| `POST` | `/api/auth/registration/` | Public (throttled) | Register with email and password; returns auth token |
| `POST` | `/api/auth/login/` | Public (throttled) | Email/password login; returns auth token |
| `POST` | `/api/auth/logout/` | Token | Revoke current auth token |
| `POST` | `/api/auth/google/` | Public (throttled) | Exchange Google OAuth `code` (+ `redirect_uri`, `code_verifier`) for auth token |
| `GET` | `/api/users/` | Token | List visible active users (public profiles and shared collaborators) |
| `GET` | `/api/users/{uuid}/` | Token | Retrieve a visible user profile |
| `GET` | `/api/users/me/` | Token | Retrieve authenticated user profile (includes `has_usable_password`) |
| `GET` | `/api/users/me/stats/` | Token | Counts of `lists_created`, `items_reserved`, and `collaborations` |
| `GET, POST` | `/api/users/me/api-keys/` | Web Token / Session only | List active PATs or create a new PAT (max 5 active; returns plaintext `token` once) |
| `DELETE` | `/api/users/me/api-keys/{uuid}/` | Web Token / Session only | Revoke an active PAT |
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
| `POST` | `/api/lists/{id}/bulk_add_items/` | Owner / Editor | Atomically add 1–200 items to the wishlist |
| `POST` | `/api/lists/{id}/reorder_items/` | Owner / Editor | Atomically update item `position` ordering |
| `POST` | `/api/lists/{id}/add_collaborator/` | Owner | Add or update a collaborator by `user_identifier` (email) or `user_id` |
| `POST` | `/api/lists/{id}/remove_collaborator/` | Owner | Remove a collaborator from the wishlist |
| `GET, POST` | `/api/items/` | Public or Share Token read / Role write | List accessible items (supports `?list=<id>` and `?taken_by=me`) or create an item |
| `GET, PUT, PATCH, DELETE` | `/api/items/{id}/` | Public or Share Token read / Owner or Editor write | Retrieve, update, or delete a wishlist item |
| `POST` | `/api/items/{id}/take/` | Token (list access) | Atomically reserve an item (`409 Conflict` if already reserved) |
| `POST` | `/api/items/{id}/untake/` | Reserver / List Owner | Release a reservation on an item |
| `POST` | `/api/items/bulk_update/` | Owner / Editor (`write` PAT) | Atomically update 1–200 items across accessible lists (all-or-nothing, preserves Surprise Mode) |
| `POST` | `/api/items/bulk_delete/` | Owner / Editor (`delete` PAT) | Atomically delete 1–200 items across accessible lists (all-or-nothing) |
| `POST` | `/api/core/feedback/` | Token | Submit categorized feedback (`bug`, `feature`, `general`) |

## Testing & Verification

### Backend

Run Django system checks and the 79-test backend suite (configuration & deployment guards, authentication, Google OAuth + PKCE, PAT lifecycle/scopes/throttling, atomic 200-item bulk endpoints, list visibility, IDOR/access permissions, reservations, sharing, N+1 query bounds, and user lifecycle). `python manage.py test` defaults to a hermetic in-memory SQLite database automatically; set `TEST_USE_POSTGRES=true` to run against a configured PostgreSQL instance:

```bash
cd backend
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test --verbosity=2
```

### MCP Server

Run the 34-test `pytest` suite (mocking Django with `respx`; covers PAT extraction, 15s `whoami` TTL cache, CORS/`/health`, dynamic per-tier `tools/list` & `tools/call` over Streamable HTTP, bounded rate limiting + `429`/`Retry-After`, 1 MiB body limit `413`, UUID path-traversal guards, all 25 tools, 5 resources, 3 prompts, and HTTP error translation):

```bash
cd mcp_server
pytest -v
```

### Frontend

Runs ESLint, 9 unit tests (including `mcpUtils` and EN/SK/CS locale key parity), and a Vite production build:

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
│   ├── api/                    # DRF viewsets, PAT auth/scopes/throttles, bulk endpoints, OAuth, test suite
│   ├── core/                   # Health check & user feedback app
│   ├── lists/                  # List, ListItem, and ListCollaborator models & migrations
│   ├── users/                  # Custom UUID User, Follow, and PersonalAccessToken models & migrations
│   ├── wishlist_project/       # Django settings, root URL routing, WSGI/ASGI
│   ├── .env.example            # Backend environment variable template
│   ├── Dockerfile              # Hardened non-root Python 3.12 + Gunicorn production image
│   ├── manage.py
│   └── requirements.txt
├── mcp_server/
│   ├── src/efli_mcp/           # FastMCP server, PAT auth/cache, rate limiter, Django client, 25 tools, 5 resources, 3 prompts
│   ├── tests/                  # pytest + respx test suite (34 tests)
│   ├── Dockerfile              # Hardened non-root Python 3.12 + Uvicorn production image
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── public/                 # Static brand icons, PWA manifest, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/         # Accessible modals/drawer, MCP PAT manager & Setup Guide modal, list subcomponents, UI kit
│   │   ├── context/            # Memoized AuthContext provider
│   │   ├── hooks/              # Visibility-aware useAdaptivePolling hook
│   │   ├── locales/            # Bundled i18n translations (en.json, sk.json, cs.json)
│   │   ├── pages/              # Landing, Dashboard, ListDetail, JoinList, Profile, GoogleCallback, NotFound
│   │   ├── services/           # Configured Axios API client & endpoint wrappers
│   │   ├── styles/             # Theme component presets
│   │   ├── utils/              # PKCE/OAuth helpers, MCP URL helpers, safe storage, URL validation, unit tests
│   │   ├── App.jsx             # Route definitions & ErrorBoundary root
│   │   └── i18n.js             # i18next configuration
│   ├── .env.example            # Frontend environment variable template
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json             # Security headers & SPA rewrite rules
│   └── vite.config.js
├── Caddyfile                   # Reverse proxy TLS, security headers, secret stripping & /mcp routing
├── docker-compose.yml          # Local development stack (PostgreSQL 16 + Django + FastMCP)
├── docker-compose.prod.yml     # Production stack (Caddy 2.9 + Gunicorn backend + FastMCP)
├── ER-diagram.dbml             # Database schema in DBML format
├── LICENSE                     # MIT License
└── README.md
```

## Database Schema

The full entity-relationship definition is maintained in [`ER-diagram.dbml`](./ER-diagram.dbml) (compatible with [dbdiagram.io](https://dbdiagram.io)) and mirrors the Django models in `backend/users/models.py`, `backend/lists/models.py`, and `backend/core/models.py`.

## License

Released under the [MIT License](./LICENSE). Copyright (c) 2025-2026 efli contributors.

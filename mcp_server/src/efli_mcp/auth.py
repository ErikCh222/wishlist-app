"""PAT authentication, whoami introspection with TTL cache, and tier helpers."""

from __future__ import annotations

import hashlib
import time
from collections import OrderedDict
from contextvars import ContextVar, Token
from dataclasses import dataclass
from typing import Callable, Literal

import httpx

from efli_mcp.config import Settings

PAT_PREFIX = "efli_pat_"
Tier = Literal["read", "write", "delete"]

TIER_LEVELS: dict[str, int] = {
    "read": 1,
    "write": 2,
    "delete": 3,
}


@dataclass(frozen=True)
class AuthContext:
    """Verified PAT identity attached to the current async request context."""

    token: str
    token_hash: str
    user_id: str
    email: str
    token_id: str
    token_name: str
    tier: Tier
    expires_at: str | None = None


class AuthError(Exception):
    """Raised when PAT extraction or backend introspection fails."""

    def __init__(self, status_code: int, message: str, *, retry_after: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.retry_after = retry_after


_current_auth: ContextVar[AuthContext | None] = ContextVar("efli_current_auth", default=None)


def get_current_auth() -> AuthContext:
    """Return the active AuthContext for this request or raise PermissionError."""
    ctx = _current_auth.get()
    if ctx is None:
        raise PermissionError("Authentication required.")
    return ctx


def get_optional_auth() -> AuthContext | None:
    """Return the active AuthContext if set, otherwise None."""
    return _current_auth.get()


def set_current_auth(ctx: AuthContext | None) -> Token[AuthContext | None]:
    return _current_auth.set(ctx)


def reset_current_auth(token: Token[AuthContext | None]) -> None:
    _current_auth.reset(token)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def extract_pat(authorization_header: str | None) -> str | None:
    """
    Extract a Bearer PAT (`efli_pat_*`) from an Authorization header.
    Returns None if missing, not Bearer, or not prefixed with `efli_pat_`.
    """
    if not authorization_header:
        return None
    parts = authorization_header.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1].strip()
    if not token.startswith(PAT_PREFIX) or len(token) <= len(PAT_PREFIX) or any(c.isspace() for c in token):
        return None
    return token


def tier_allows(actual_tier: str, required_tier: str) -> bool:
    """Return True if actual_tier satisfies required_tier."""
    actual_level = TIER_LEVELS.get(actual_tier, 0)
    required_level = TIER_LEVELS.get(required_tier)
    if required_level is None:
        return False
    return actual_level >= required_level


class TokenIntrospector:
    """Introspects PATs via Django `/api/mcp/whoami/` with a bounded short-TTL cache."""

    def __init__(
        self,
        settings: Settings,
        *,
        http_client: httpx.AsyncClient | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._settings = settings
        self._http_client = http_client
        self._clock = clock
        self._cache: OrderedDict[str, tuple[float, AuthContext]] = OrderedDict()

    def _get_cached(self, token_hash: str) -> AuthContext | None:
        entry = self._cache.get(token_hash)
        if entry is None:
            return None
        expires_at, ctx = entry
        if self._clock() >= expires_at:
            self._cache.pop(token_hash, None)
            return None
        self._cache.move_to_end(token_hash)
        return ctx

    def _put_cached(self, token_hash: str, ctx: AuthContext) -> None:
        ttl = self._settings.whoami_cache_ttl_seconds
        if ttl <= 0:
            return
        self._cache[token_hash] = (self._clock() + ttl, ctx)
        self._cache.move_to_end(token_hash)
        while len(self._cache) > self._settings.whoami_cache_max_size:
            self._cache.popitem(last=False)

    def clear_cache(self) -> None:
        self._cache.clear()

    async def introspect(self, raw_token: str) -> AuthContext:
        if not self._settings.mcp_internal_secret:
            raise AuthError(503, "MCP server is missing MCP_INTERNAL_SECRET configuration.")

        token_hash = hash_token(raw_token)
        cached = self._get_cached(token_hash)
        if cached is not None:
            return cached

        url = f"{self._settings.api_base_url}/mcp/whoami/"
        headers = {
            "Authorization": f"Bearer {raw_token}",
            "X-MCP-Internal-Secret": self._settings.mcp_internal_secret,
            "X-Forwarded-Proto": "https",
            "Host": self._settings.internal_host_header,
            "Accept": "application/json",
        }

        try:
            if self._http_client is not None:
                response = await self._http_client.get(url, headers=headers)
            else:
                async with httpx.AsyncClient(timeout=self._settings.http_timeout_seconds) as client:
                    response = await client.get(url, headers=headers)
        except httpx.RequestError as exc:
            raise AuthError(502, "Authentication backend is temporarily unavailable.") from exc

        if response.status_code == 429:
            retry_after_raw = response.headers.get("Retry-After")
            retry_after = int(retry_after_raw) if retry_after_raw and retry_after_raw.isdigit() else 60
            raise AuthError(429, "Rate limit exceeded.", retry_after=retry_after)

        if response.status_code in (401, 403):
            raise AuthError(401, "Invalid, revoked, or expired Personal Access Token.")

        if response.status_code != 200:
            raise AuthError(502, f"Authentication backend returned unexpected status {response.status_code}.")

        try:
            payload = response.json()
        except ValueError as exc:
            raise AuthError(502, "Authentication backend returned invalid JSON.") from exc

        tier = payload.get("tier")
        if tier not in TIER_LEVELS:
            raise AuthError(502, "Authentication backend returned an unrecognized token tier.")

        ctx = AuthContext(
            token=raw_token,
            token_hash=token_hash,
            user_id=str(payload.get("user_id", "")),
            email=str(payload.get("email", "")),
            token_id=str(payload.get("token_id", "")),
            token_name=str(payload.get("token_name", "")),
            tier=tier,
            expires_at=payload.get("expires_at"),
        )
        self._put_cached(token_hash, ctx)
        return ctx

"""Shared pytest fixtures and helpers for efli_mcp tests."""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest
import respx

from efli_mcp.auth import AuthContext, Tier, hash_token
from efli_mcp.config import Settings

API_BASE = "http://backend:8000/api"
INTERNAL_SECRET = "test-internal-secret-value"


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        api_base_url=API_BASE,
        internal_host_header="backend",
        mcp_internal_secret=INTERNAL_SECRET,
        whoami_cache_ttl_seconds=15.0,
        whoami_cache_max_size=64,
        rate_limit_per_min=30,
        rate_limit_per_hour=300,
        invalid_ip_rate_limit_per_min=15,
        rate_limit_max_keys=100,
        max_request_body_bytes=1_048_576,
        cors_allowed_origins=("*",),
        http_timeout_seconds=5.0,
        host="127.0.0.1",
        port=8001,
    )


def make_auth_context(tier: Tier = "delete", token: str | None = None) -> AuthContext:
    raw = token or f"efli_pat_test_{tier}_token_123456"
    return AuthContext(
        token=raw,
        token_hash=hash_token(raw),
        user_id="11111111-1111-1111-1111-111111111111",
        email="alice@example.com",
        token_id="22222222-2222-2222-2222-222222222222",
        token_name=f"test-{tier}-pat",
        tier=tier,
        expires_at="2027-06-01T00:00:00Z",
    )


def mock_whoami(
    router: respx.MockRouter,
    *,
    tier: Tier = "read",
    status_code: int = 200,
    token_name: str = "test-pat",
) -> respx.Route:
    if status_code != 200:
        return router.get(f"{API_BASE}/mcp/whoami/").mock(
            return_value=httpx.Response(status_code, json={"detail": "Invalid token."})
        )
    return router.get(f"{API_BASE}/mcp/whoami/").mock(
        return_value=httpx.Response(
            200,
            json={
                "user_id": "11111111-1111-1111-1111-111111111111",
                "email": "alice@example.com",
                "token_id": "22222222-2222-2222-2222-222222222222",
                "token_name": token_name,
                "tier": tier,
                "expires_at": "2027-06-01T00:00:00Z",
            },
        )
    )


def parse_mcp_http_response(response: httpx.Response) -> dict[str, Any]:
    """Parse either JSON or SSE-framed JSON-RPC response from Streamable HTTP."""
    content_type = response.headers.get("content-type", "")
    if "text/event-stream" in content_type:
        for line in response.text.splitlines():
            if line.startswith("data:"):
                data = line[len("data:") :].strip()
                if data:
                    return json.loads(data)
        raise AssertionError(f"No JSON-RPC data event found in SSE body: {response.text!r}")
    return response.json()

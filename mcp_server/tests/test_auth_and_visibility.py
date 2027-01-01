"""Tests for PAT authentication, whoami TTL caching, CORS, /health, and dynamic tier visibility."""

from __future__ import annotations

import httpx
import pytest
import respx

from efli_mcp.auth import TokenIntrospector, extract_pat, tier_allows
from efli_mcp.config import Settings
from efli_mcp.server import create_app
from efli_mcp.tools import TOOL_TIERS
from tests.conftest import API_BASE, INTERNAL_SECRET, mock_whoami, parse_mcp_http_response

MCP_HEADERS = {
    "Accept": "application/json, text/event-stream",
    "Content-Type": "application/json",
}

FORBIDDEN_TOOLS = {
    "rotate_share_token",
    "delete_account",
    "change_password",
    "login",
    "logout",
    "register",
    "create_api_key",
    "list_api_keys",
    "revoke_api_key",
}


def test_extract_pat_validation() -> None:
    assert extract_pat(None) is None
    assert extract_pat("") is None
    assert extract_pat("Token abc123") is None
    assert extract_pat("Bearer abc123") is None
    assert extract_pat("Bearer efli_pat_") is None
    assert extract_pat("Bearer efli_pat_has space") is None
    assert extract_pat("Bearer efli_pat_valid123") == "efli_pat_valid123"
    assert extract_pat("bearer efli_pat_CaseInsensitiveScheme") == "efli_pat_CaseInsensitiveScheme"


def test_tier_allows_hierarchy() -> None:
    assert tier_allows("read", "read") is True
    assert tier_allows("read", "write") is False
    assert tier_allows("read", "delete") is False
    assert tier_allows("write", "read") is True
    assert tier_allows("write", "write") is True
    assert tier_allows("write", "delete") is False
    assert tier_allows("delete", "read") is True
    assert tier_allows("delete", "write") is True
    assert tier_allows("delete", "delete") is True
    assert tier_allows("unknown", "read") is False


def test_tool_tier_counts_and_exclusions() -> None:
    read_tools = {k for k, v in TOOL_TIERS.items() if v == "read"}
    write_tools = {k for k, v in TOOL_TIERS.items() if v == "write"}
    delete_tools = {k for k, v in TOOL_TIERS.items() if v == "delete"}
    assert len(read_tools) == 7
    assert len(write_tools) == 14
    assert len(delete_tools) == 4
    assert len(TOOL_TIERS) == 25
    assert TOOL_TIERS.keys().isdisjoint(FORBIDDEN_TOOLS)


@pytest.mark.asyncio
async def test_health_and_cors_headers(test_settings: Settings) -> None:
    app = create_app(test_settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://mcp.test",
        ) as client:
            health_resp = await client.get("/health")
            assert health_resp.status_code == 200
            assert health_resp.json() == {"status": "ok"}

            preflight = await client.options(
                "/mcp",
                headers={
                    "Origin": "https://claude.ai",
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "Authorization, Content-Type",
                },
            )
            assert preflight.status_code == 200
            assert "Mcp-Session-Id" in preflight.headers.get("access-control-allow-headers", "")

            cors_get = await client.get("/health", headers={"Origin": "https://claude.ai"})
            assert cors_get.status_code == 200
            assert "Mcp-Session-Id" in cors_get.headers.get("access-control-expose-headers", "")


@pytest.mark.asyncio
async def test_rejects_missing_and_non_pat_tokens_with_401(test_settings: Settings) -> None:
    app = create_app(test_settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://mcp.test",
        ) as client:
            for header in (
                {},
                {"Authorization": "Token drf-web-token-123"},
                {"Authorization": "Bearer not-a-pat"},
                {"Authorization": "Bearer efli_pat_"},
            ):
                resp = await client.post(
                    "/mcp",
                    headers={**MCP_HEADERS, **header},
                    json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
                )
                assert resp.status_code == 401
                assert resp.headers.get("www-authenticate") == "Bearer"


@pytest.mark.asyncio
async def test_fails_closed_when_internal_secret_missing(test_settings: Settings) -> None:
    misconfigured = Settings(**{**test_settings.__dict__, "mcp_internal_secret": ""})
    app = create_app(misconfigured)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://mcp.test",
        ) as client:
            resp = await client.post(
                "/mcp",
                headers={**MCP_HEADERS, "Authorization": "Bearer efli_pat_abc123"},
                json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            )
            assert resp.status_code == 503


@pytest.mark.asyncio
async def test_whoami_headers_and_15s_ttl_cache(test_settings: Settings) -> None:
    now = [1000.0]

    with respx.mock(assert_all_called=True) as router:
        route = mock_whoami(router, tier="write")
        introspector = TokenIntrospector(test_settings, clock=lambda: now[0])

        ctx1 = await introspector.introspect("efli_pat_cache_test_1")
        assert ctx1.tier == "write"
        assert route.call_count == 1

        sent_headers = route.calls[0].request.headers
        assert sent_headers["authorization"] == "Bearer efli_pat_cache_test_1"
        assert sent_headers["x-mcp-internal-secret"] == INTERNAL_SECRET
        assert sent_headers["x-forwarded-proto"] == "https"
        assert sent_headers["host"] == "backend"

        # Within 15s TTL -> cached, no second HTTP request
        now[0] += 10.0
        ctx2 = await introspector.introspect("efli_pat_cache_test_1")
        assert ctx2 == ctx1
        assert route.call_count == 1

        # After 15s TTL -> re-introspected
        now[0] += 6.0
        ctx3 = await introspector.introspect("efli_pat_cache_test_1")
        assert ctx3.tier == "write"
        assert route.call_count == 2


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("tier", "expected_count"),
    [
        ("read", 7),
        ("write", 21),
        ("delete", 25),
    ],
)
async def test_dynamic_tools_list_per_tier_over_streamable_http(
    test_settings: Settings,
    tier: str,
    expected_count: int,
) -> None:
    with respx.mock(base_url=API_BASE, assert_all_called=True) as router:
        mock_whoami(router, tier=tier)  # type: ignore[arg-type]

        app = create_app(test_settings)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                resp = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "Authorization": f"Bearer efli_pat_{tier}_visibility",
                    },
                    json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}},
                )
                assert resp.status_code == 200
                body = parse_mcp_http_response(resp)
                tools = body["result"]["tools"]
                names = {t["name"] for t in tools}

                assert len(names) == expected_count
                assert names.isdisjoint(FORBIDDEN_TOOLS)

                if tier == "read":
                    assert "list_wishlists" in names
                    assert "create_wishlist" not in names
                    assert "delete_wishlist" not in names
                elif tier == "write":
                    assert "list_wishlists" in names
                    assert "create_wishlist" in names
                    assert "delete_wishlist" not in names
                elif tier == "delete":
                    assert "delete_wishlist" in names
                    assert "delete_items_bulk" in names
                    assert "remove_collaborator" in names


@pytest.mark.asyncio
async def test_execution_tier_guard_blocks_unauthorized_tool_calls(test_settings: Settings) -> None:
    with respx.mock(base_url=API_BASE) as router:
        mock_whoami(router, tier="read")
        app = create_app(test_settings)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                resp = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "Authorization": "Bearer efli_pat_read_only_call",
                    },
                    json={
                        "jsonrpc": "2.0",
                        "id": 2,
                        "method": "tools/call",
                        "params": {"name": "create_wishlist", "arguments": {"title": "Blocked"}},
                    },
                )
                assert resp.status_code == 200
                body = parse_mcp_http_response(resp)
                assert body["result"]["isError"] is True
                text = body["result"]["content"][0]["text"]
                assert "requires PAT tier 'write'" in text

    with respx.mock(base_url=API_BASE) as router:
        mock_whoami(router, tier="write")
        app = create_app(test_settings)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                resp = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "Authorization": "Bearer efli_pat_write_only_call",
                    },
                    json={
                        "jsonrpc": "2.0",
                        "id": 3,
                        "method": "tools/call",
                        "params": {"name": "delete_wishlist", "arguments": {"list_id": 1}},
                    },
                )
                assert resp.status_code == 200
                body = parse_mcp_http_response(resp)
                assert body["result"]["isError"] is True
                text = body["result"]["content"][0]["text"]
                assert "requires PAT tier 'delete'" in text


@pytest.mark.asyncio
async def test_request_body_size_limit_returns_413(test_settings: Settings) -> None:
    """Regression test: oversized bodies (Content-Length and chunked) are rejected with HTTP 413."""
    small_limit = Settings(**{**test_settings.__dict__, "max_request_body_bytes": 1024})
    with respx.mock(base_url=API_BASE) as router:
        mock_whoami(router, tier="read")
        app = create_app(small_limit)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                # 1) Rejected early via Content-Length
                oversized_payload = b"{" + b"a" * 2048 + b"}"
                resp_cl = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "Authorization": "Bearer efli_pat_body_limit_test",
                    },
                    content=oversized_payload,
                )
                assert resp_cl.status_code == 413

                # 2) Rejected during streaming/chunked body read (no Content-Length)
                async def _chunked_body():
                    yield b"{" + b"b" * 600
                    yield b"c" * 600 + b"}"

                resp_chunked = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "Authorization": "Bearer efli_pat_body_limit_test",
                    },
                    content=_chunked_body(),
                )
                assert resp_chunked.status_code == 413

"""Tests for bounded sliding-window rate limiting (per-PAT and per-IP)."""

from __future__ import annotations

import httpx
import pytest
import respx

from efli_mcp.config import Settings
from efli_mcp.rate_limit import RateLimiter, extract_client_ip
from efli_mcp.server import create_app
from tests.conftest import API_BASE, mock_whoami

MCP_HEADERS = {
    "Accept": "application/json, text/event-stream",
    "Content-Type": "application/json",
}


def test_extract_client_ip_uses_rightmost_xff() -> None:
    # Behind Caddy, rightmost XFF entry is the real peer IP (prevents spoofing leftmost).
    assert extract_client_ip({"x-forwarded-for": "1.2.3.4, 203.0.113.5"}, "10.0.0.1") == "203.0.113.5"
    assert extract_client_ip({}, "198.51.100.7") == "198.51.100.7"
    assert extract_client_ip({}, None) == "unknown"


def test_pat_minute_and_hour_sliding_windows() -> None:
    now = [100.0]
    limiter = RateLimiter(
        pat_per_min=3,
        pat_per_hour=5,
        invalid_ip_per_min=2,
        max_keys=10,
        clock=lambda: now[0],
    )

    # First 3 in minute 0 allowed
    for _ in range(3):
        assert limiter.check_pat("pat-hash-1").allowed is True
    # 4th in same minute blocked
    blocked_min = limiter.check_pat("pat-hash-1")
    assert blocked_min.allowed is False
    assert blocked_min.limit_scope == "pat_minute"
    assert blocked_min.retry_after >= 1

    # Advance 61s -> minute window resets, hour window has 3 recorded; 2 more allowed (total 5)
    now[0] += 61.0
    assert limiter.check_pat("pat-hash-1").allowed is True
    assert limiter.check_pat("pat-hash-1").allowed is True
    # 6th within the hour blocked by hour window
    blocked_hr = limiter.check_pat("pat-hash-1")
    assert blocked_hr.allowed is False
    assert blocked_hr.limit_scope == "pat_hour"
    assert blocked_hr.retry_after >= 1


def test_rate_limiter_memory_is_bounded() -> None:
    limiter = RateLimiter(pat_per_min=30, pat_per_hour=300, invalid_ip_per_min=15, max_keys=5)
    for i in range(25):
        assert limiter.check_pat(f"pat-{i}").allowed is True
        assert limiter.check_invalid_ip(f"192.0.2.{i}").allowed is True

    assert len(limiter._pat_store._entries) == 5
    assert len(limiter._ip_store._entries) == 5


@pytest.mark.asyncio
async def test_http_429_with_retry_after_for_invalid_ip(test_settings: Settings) -> None:
    strict_settings = Settings(
        **{
            **test_settings.__dict__,
            "invalid_ip_rate_limit_per_min": 2,
        }
    )
    app = create_app(strict_settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://mcp.test",
        ) as client:
            for _ in range(2):
                resp = await client.post(
                    "/mcp",
                    headers={**MCP_HEADERS, "X-Forwarded-For": "203.0.113.99"},
                    json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
                )
                assert resp.status_code == 401

            third = await client.post(
                "/mcp",
                headers={**MCP_HEADERS, "X-Forwarded-For": "203.0.113.99"},
                json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            )
            assert third.status_code == 429
            assert int(third.headers["retry-after"]) >= 1


@pytest.mark.asyncio
async def test_http_429_with_retry_after_for_pat_limit(test_settings: Settings) -> None:
    strict_settings = Settings(
        **{
            **test_settings.__dict__,
            "rate_limit_per_min": 2,
            "rate_limit_per_hour": 10,
        }
    )
    with respx.mock(base_url=API_BASE) as router:
        mock_whoami(router, tier="read")
        app = create_app(strict_settings)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                auth_headers = {**MCP_HEADERS, "Authorization": "Bearer efli_pat_rate_limited"}
                for req_id in (1, 2):
                    resp = await client.post(
                        "/mcp",
                        headers=auth_headers,
                        json={"jsonrpc": "2.0", "id": req_id, "method": "tools/list", "params": {}},
                    )
                    assert resp.status_code == 200

                third = await client.post(
                    "/mcp",
                    headers=auth_headers,
                    json={"jsonrpc": "2.0", "id": 3, "method": "tools/list", "params": {}},
                )
                assert third.status_code == 429
                assert int(third.headers["retry-after"]) >= 1


@pytest.mark.asyncio
async def test_invalid_pat_flood_short_circuits_before_backend_whoami(test_settings: Settings) -> None:
    """Regression test: once an IP hits invalid_ip_rate_limit_per_min, invalid PATs return 429 without calling Django."""
    strict_settings = Settings(
        **{
            **test_settings.__dict__,
            "invalid_ip_rate_limit_per_min": 2,
        }
    )
    with respx.mock(base_url=API_BASE) as router:
        whoami_route = mock_whoami(router, status_code=401)
        app = create_app(strict_settings)
        async with app.router.lifespan_context(app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://mcp.test",
            ) as client:
                for i in range(2):
                    resp = await client.post(
                        "/mcp",
                        headers={
                            **MCP_HEADERS,
                            "X-Forwarded-For": "203.0.113.77",
                            "Authorization": f"Bearer efli_pat_random_invalid_{i}",
                        },
                        json={"jsonrpc": "2.0", "id": i, "method": "tools/list"},
                    )
                    assert resp.status_code == 401
                assert whoami_route.call_count == 2

                # 3rd attempt with a brand-new invalid PAT must be blocked BEFORE calling whoami
                blocked = await client.post(
                    "/mcp",
                    headers={
                        **MCP_HEADERS,
                        "X-Forwarded-For": "203.0.113.77",
                        "Authorization": "Bearer efli_pat_random_invalid_flood",
                    },
                    json={"jsonrpc": "2.0", "id": 99, "method": "tools/list"},
                )
                assert blocked.status_code == 429
                assert int(blocked.headers["retry-after"]) >= 1
                assert whoami_route.call_count == 2

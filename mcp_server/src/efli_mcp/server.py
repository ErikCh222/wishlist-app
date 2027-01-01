"""FastMCP server assembly, dynamic PAT tier filtering, and ASGI HTTP boundary."""

from __future__ import annotations

from typing import Any, Sequence

import httpx
from fastmcp import FastMCP
from fastmcp.exceptions import ToolError
from fastmcp.server.middleware import CallNext, Middleware, MiddlewareContext
from fastmcp.tools import Tool
from mcp import types as mt
from starlette.middleware import Middleware as StarletteMiddleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp, Receive, Scope, Send

from efli_mcp.auth import (
    AuthError,
    TokenIntrospector,
    extract_pat,
    get_optional_auth,
    reset_current_auth,
    set_current_auth,
    tier_allows,
)
from efli_mcp.client import EfliApiClient
from efli_mcp.config import Settings
from efli_mcp.docs import SERVER_INSTRUCTIONS
from efli_mcp.rate_limit import RateLimiter, extract_client_ip
from efli_mcp.resources import register_resources_and_prompts
from efli_mcp.tools import TOOL_TIERS, register_tools


class TierEnforcementMiddleware(Middleware):
    """
    Dynamically filters `tools/list` to tools permitted by the caller's PAT tier
    and enforces tier authorization on `tools/call`.
    """

    async def on_list_tools(
        self,
        context: MiddlewareContext[mt.ListToolsRequest],
        call_next: CallNext[mt.ListToolsRequest, Sequence[Tool]],
    ) -> Sequence[Tool]:
        tools = await call_next(context)
        auth = get_optional_auth()
        if auth is None:
            return []
        return [
            tool
            for tool in tools
            if tool.name in TOOL_TIERS and tier_allows(auth.tier, TOOL_TIERS[tool.name])
        ]

    async def on_call_tool(
        self,
        context: MiddlewareContext[mt.CallToolRequestParams],
        call_next: CallNext[mt.CallToolRequestParams, Any],
    ) -> Any:
        auth = get_optional_auth()
        if auth is None:
            raise ToolError("Authentication required.")

        tool_name = context.message.name
        required_tier = TOOL_TIERS.get(tool_name)
        if required_tier is None:
            raise ToolError(f"Unknown tool: '{tool_name}'.")
        if not tier_allows(auth.tier, required_tier):
            raise ToolError(
                f"Permission denied: tool '{tool_name}' requires PAT tier '{required_tier}', "
                f"but your token has tier '{auth.tier}'."
            )
        return await call_next(context)


class PatAuthAndRateLimitMiddleware:
    """
    Pure ASGI middleware protecting `/mcp*`:
    - Allows `GET /health` and CORS `OPTIONS` preflight unauthenticated.
    - Requires `Authorization: Bearer efli_pat_*`, introspected via Django `/api/mcp/whoami/`.
    - Applies per-IP sliding-window rate limits to missing/invalid tokens (HTTP 429 + Retry-After).
    - Applies per-PAT sliding-window rate limits (minute + hour) to valid tokens (HTTP 429 + Retry-After).
    """

    def __init__(
        self,
        app: ASGIApp,
        *,
        introspector: TokenIntrospector,
        rate_limiter: RateLimiter,
        max_request_body_bytes: int = 1_048_576,
    ) -> None:
        self.app = app
        self._introspector = introspector
        self._rate_limiter = rate_limiter
        self._max_request_body_bytes = max_request_body_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path: str = scope.get("path", "")
        method: str = scope.get("method", "").upper()

        if path == "/health" or method == "OPTIONS":
            await self.app(scope, receive, send)
            return

        headers = {
            key.decode("latin1").lower(): value.decode("latin1")
            for key, value in scope.get("headers", [])
        }

        # Enforce Content-Length bound early before auth/introspection work.
        content_length_raw = headers.get("content-length")
        if content_length_raw is not None:
            try:
                content_length = int(content_length_raw)
            except ValueError:
                await self._send_json(
                    scope,
                    receive,
                    send,
                    status_code=400,
                    payload={"detail": "Invalid Content-Length header."},
                )
                return
            if content_length < 0:
                await self._send_json(
                    scope,
                    receive,
                    send,
                    status_code=400,
                    payload={"detail": "Invalid Content-Length header."},
                )
                return
            if content_length > self._max_request_body_bytes:
                await self._send_json(
                    scope,
                    receive,
                    send,
                    status_code=413,
                    payload={"detail": "Request body too large."},
                )
                return

        client = scope.get("client")
        client_host = client[0] if client else None
        client_ip = extract_client_ip(headers, client_host)

        raw_token = extract_pat(headers.get("authorization"))
        if raw_token is None:
            ip_limit = self._rate_limiter.check_invalid_ip(client_ip)
            if not ip_limit.allowed:
                await self._send_json(
                    scope,
                    receive,
                    send,
                    status_code=429,
                    payload={"detail": "Too many invalid authentication attempts."},
                    headers={"Retry-After": str(ip_limit.retry_after)},
                )
                return
            await self._send_json(
                scope,
                receive,
                send,
                status_code=401,
                payload={
                    "detail": (
                        "Authentication required. Provide 'Authorization: Bearer efli_pat_...' "
                        "using a Personal Access Token from efli."
                    )
                },
                headers={"WWW-Authenticate": "Bearer"},
            )
            return

        # Pre-check invalid-IP rate limit BEFORE calling backend whoami to prevent
        # backend/DB amplification from invalid `efli_pat_*` floods.
        ip_blocked = self._rate_limiter.is_invalid_ip_blocked(client_ip)
        if not ip_blocked.allowed:
            await self._send_json(
                scope,
                receive,
                send,
                status_code=429,
                payload={"detail": "Too many invalid authentication attempts."},
                headers={"Retry-After": str(ip_blocked.retry_after)},
            )
            return

        try:
            auth_ctx = await self._introspector.introspect(raw_token)
        except AuthError as err:
            if err.status_code == 401:
                ip_limit = self._rate_limiter.check_invalid_ip(client_ip)
                if not ip_limit.allowed:
                    await self._send_json(
                        scope,
                        receive,
                        send,
                        status_code=429,
                        payload={"detail": "Too many invalid authentication attempts."},
                        headers={"Retry-After": str(ip_limit.retry_after)},
                    )
                    return
                await self._send_json(
                    scope,
                    receive,
                    send,
                    status_code=401,
                    payload={"detail": err.message},
                    headers={"WWW-Authenticate": "Bearer"},
                )
                return

            extra_headers = {"Retry-After": str(err.retry_after)} if err.retry_after else None
            await self._send_json(
                scope,
                receive,
                send,
                status_code=err.status_code,
                payload={"detail": err.message},
                headers=extra_headers,
            )
            return

        pat_limit = self._rate_limiter.check_pat(auth_ctx.token_hash)
        if not pat_limit.allowed:
            await self._send_json(
                scope,
                receive,
                send,
                status_code=429,
                payload={"detail": "Rate limit exceeded for this Personal Access Token."},
                headers={"Retry-After": str(pat_limit.retry_after)},
            )
            return

        # Enforce actual body size limit for chunked / streaming request bodies.
        downstream_receive = receive
        if method in ("POST", "PUT", "PATCH"):
            chunks: list[bytes] = []
            total_bytes = 0
            while True:
                message = await receive()
                if message["type"] != "http.request":
                    break
                chunk = message.get("body", b"")
                total_bytes += len(chunk)
                if total_bytes > self._max_request_body_bytes:
                    await self._send_json(
                        scope,
                        receive,
                        send,
                        status_code=413,
                        payload={"detail": "Request body too large."},
                    )
                    return
                if chunk:
                    chunks.append(chunk)
                if not message.get("more_body", False):
                    break

            body_bytes = b"".join(chunks)
            body_sent = False

            async def _replay_receive() -> dict[str, Any]:
                nonlocal body_sent
                if not body_sent:
                    body_sent = True
                    return {"type": "http.request", "body": body_bytes, "more_body": False}
                return await receive()

            downstream_receive = _replay_receive

        ctx_token = set_current_auth(auth_ctx)
        try:
            await self.app(scope, downstream_receive, send)
        finally:
            reset_current_auth(ctx_token)

    @staticmethod
    async def _send_json(
        scope: Scope,
        receive: Receive,
        send: Send,
        *,
        status_code: int,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> None:
        response = JSONResponse(payload, status_code=status_code, headers=headers)
        await response(scope, receive, send)


def build_mcp_server(
    settings: Settings | None = None,
    *,
    http_client: httpx.AsyncClient | None = None,
    rate_limiter: RateLimiter | None = None,
    introspector: TokenIntrospector | None = None,
) -> tuple[FastMCP, TokenIntrospector, RateLimiter]:
    """Build and wire the FastMCP instance with all 25 tools, 5 resources, and 3 prompts."""
    active_settings = settings or Settings.from_env()
    active_introspector = introspector or TokenIntrospector(active_settings, http_client=http_client)
    active_limiter = rate_limiter or RateLimiter(
        pat_per_min=active_settings.rate_limit_per_min,
        pat_per_hour=active_settings.rate_limit_per_hour,
        invalid_ip_per_min=active_settings.invalid_ip_rate_limit_per_min,
        max_keys=active_settings.rate_limit_max_keys,
    )
    api_client = EfliApiClient(active_settings, http_client=http_client)

    mcp = FastMCP(
        name="efli",
        instructions=SERVER_INSTRUCTIONS,
        middleware=[TierEnforcementMiddleware()],
    )

    @mcp.custom_route("/health", methods=["GET"])
    async def health(_request: Request) -> Response:
        return JSONResponse({"status": "ok"})

    register_tools(mcp, api_client)
    register_resources_and_prompts(mcp, api_client, active_settings)
    return mcp, active_introspector, active_limiter


def create_app(
    settings: Settings | None = None,
    *,
    http_client: httpx.AsyncClient | None = None,
    rate_limiter: RateLimiter | None = None,
    introspector: TokenIntrospector | None = None,
):
    """Create the Starlette ASGI app exposing Streamable HTTP at `/mcp` and `GET /health`."""
    active_settings = settings or Settings.from_env()
    mcp, active_introspector, active_limiter = build_mcp_server(
        active_settings,
        http_client=http_client,
        rate_limiter=rate_limiter,
        introspector=introspector,
    )

    asgi_middleware = [
        StarletteMiddleware(
            CORSMiddleware,
            allow_origins=list(active_settings.cors_allowed_origins),
            allow_credentials=False,
            allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
            allow_headers=[
                "Authorization",
                "Content-Type",
                "Accept",
                "Mcp-Session-Id",
                "Last-Event-ID",
            ],
            expose_headers=["Mcp-Session-Id"],
        ),
        StarletteMiddleware(
            PatAuthAndRateLimitMiddleware,
            introspector=active_introspector,
            rate_limiter=active_limiter,
            max_request_body_bytes=active_settings.max_request_body_bytes,
        ),
    ]

    return mcp.http_app(
        path="/mcp",
        middleware=asgi_middleware,
        stateless_http=True,
        transport="streamable-http",
    )

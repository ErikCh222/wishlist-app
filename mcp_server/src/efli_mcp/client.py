"""Async HTTP client for calling the Django efli API with crisp ToolError translation."""

from __future__ import annotations

from typing import Any

import httpx
from fastmcp.exceptions import ToolError

from efli_mcp.auth import AuthContext, get_current_auth
from efli_mcp.config import Settings


def _extract_error_message(response: httpx.Response) -> str:
    """Extract a concise human-readable message from a DRF error response."""
    try:
        data = response.json()
    except ValueError:
        text = response.text.strip()
        return text[:300] if text else f"HTTP {response.status_code}"

    if isinstance(data, dict):
        for key in ("detail", "error", "message"):
            val = data.get(key)
            if isinstance(val, str) and val.strip():
                return val.strip()
        # Flatten DRF serializer field errors cleanly.
        parts: list[str] = []
        for field, errs in data.items():
            if isinstance(errs, list):
                joined = "; ".join(str(e) for e in errs)
                parts.append(f"{field}: {joined}")
            elif isinstance(errs, dict):
                parts.append(f"{field}: {errs}")
            else:
                parts.append(f"{field}: {errs}")
        if parts:
            return "; ".join(parts)
    elif isinstance(data, list) and data:
        return "; ".join(str(item) for item in data)

    return f"HTTP {response.status_code}"


def translate_http_error(response: httpx.Response) -> ToolError:
    """Translate an upstream Django HTTP error response into a crisp MCP ToolError."""
    status = response.status_code
    message = _extract_error_message(response)

    if status == 400:
        return ToolError(f"Invalid request: {message}")
    if status == 401:
        return ToolError("Authentication failed: Personal Access Token is invalid, revoked, or expired.")
    if status == 403:
        return ToolError(f"Permission denied: {message}")
    if status == 404:
        return ToolError(f"Not found: {message}")
    if status == 409:
        return ToolError(f"Conflict: {message}")
    if status == 429:
        retry_after = response.headers.get("Retry-After")
        suffix = f" Retry after {retry_after}s." if retry_after else ""
        return ToolError(f"Rate limit exceeded.{suffix}")
    return ToolError(f"efli API error ({status}): {message}")


class EfliApiClient:
    """Thin async wrapper over the Django REST API using the caller's PAT."""

    def __init__(
        self,
        settings: Settings,
        *,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self._settings = settings
        self._http_client = http_client

    def _headers(self, auth: AuthContext) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {auth.token}",
            "X-MCP-Internal-Secret": self._settings.mcp_internal_secret,
            "X-Forwarded-Proto": "https",
            "Host": self._settings.internal_host_header,
            "Accept": "application/json",
        }

    async def request(
        self,
        method: str,
        path: str,
        *,
        auth: AuthContext | None = None,
        params: dict[str, Any] | None = None,
        json: Any = None,
    ) -> Any:
        active_auth = auth or get_current_auth()
        url = f"{self._settings.api_base_url}{path}"
        headers = self._headers(active_auth)

        try:
            if self._http_client is not None:
                response = await self._http_client.request(
                    method,
                    url,
                    headers=headers,
                    params=params,
                    json=json,
                )
            else:
                async with httpx.AsyncClient(timeout=self._settings.http_timeout_seconds) as client:
                    response = await client.request(
                        method,
                        url,
                        headers=headers,
                        params=params,
                        json=json,
                    )
        except httpx.RequestError as exc:
            raise ToolError("Unable to reach the efli API. Please try again later.") from exc

        if response.status_code >= 400:
            raise translate_http_error(response)

        if response.status_code == 204 or not response.content:
            return {"ok": True}

        try:
            return response.json()
        except ValueError:
            return {"ok": True, "text": response.text}

    async def get(self, path: str, *, params: dict[str, Any] | None = None, auth: AuthContext | None = None) -> Any:
        return await self.request("GET", path, params=params, auth=auth)

    async def post(self, path: str, *, json: Any = None, auth: AuthContext | None = None) -> Any:
        return await self.request("POST", path, json=json, auth=auth)

    async def patch(self, path: str, *, json: Any = None, auth: AuthContext | None = None) -> Any:
        return await self.request("PATCH", path, json=json, auth=auth)

    async def delete(self, path: str, *, auth: AuthContext | None = None) -> Any:
        return await self.request("DELETE", path, auth=auth)

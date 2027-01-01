"""Environment-driven configuration for the efli MCP server."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _int_env(name: str, default: int, *, minimum: int = 1) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        return default
    return max(minimum, value)


def _float_env(name: str, default: float, *, minimum: float = 0.1) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = float(raw.strip())
    except ValueError:
        return default
    return max(minimum, value)


def _csv_env(name: str, default: str) -> tuple[str, ...]:
    raw = os.getenv(name, default)
    parts = [item.strip() for item in raw.split(",") if item.strip()]
    return tuple(parts) if parts else ("*",)


@dataclass(frozen=True)
class Settings:
    api_base_url: str
    internal_host_header: str
    mcp_internal_secret: str
    whoami_cache_ttl_seconds: float
    whoami_cache_max_size: int
    rate_limit_per_min: int
    rate_limit_per_hour: int
    invalid_ip_rate_limit_per_min: int
    rate_limit_max_keys: int
    max_request_body_bytes: int
    cors_allowed_origins: tuple[str, ...]
    http_timeout_seconds: float
    host: str
    port: int

    @classmethod
    def from_env(cls) -> Settings:
        return cls(
            api_base_url=os.getenv("EFLI_API_BASE_URL", "http://backend:8000/api").rstrip("/"),
            internal_host_header=os.getenv("EFLI_INTERNAL_HOST_HEADER", "backend").strip() or "backend",
            mcp_internal_secret=os.getenv("MCP_INTERNAL_SECRET", "").strip(),
            whoami_cache_ttl_seconds=_float_env("MCP_WHOAMI_CACHE_TTL_SECONDS", 15.0, minimum=0.0),
            whoami_cache_max_size=_int_env("MCP_WHOAMI_CACHE_MAX_SIZE", 2048),
            rate_limit_per_min=_int_env("MCP_RATE_LIMIT_PER_MIN", 30),
            rate_limit_per_hour=_int_env("MCP_RATE_LIMIT_PER_HOUR", 300),
            invalid_ip_rate_limit_per_min=_int_env("MCP_INVALID_IP_RATE_LIMIT_PER_MIN", 15),
            rate_limit_max_keys=_int_env("MCP_RATE_LIMIT_MAX_KEYS", 10000),
            max_request_body_bytes=_int_env("MCP_MAX_REQUEST_BODY_BYTES", 1_048_576, minimum=1024),
            cors_allowed_origins=_csv_env("MCP_CORS_ALLOWED_ORIGINS", "*"),
            http_timeout_seconds=_float_env("MCP_HTTP_TIMEOUT_SECONDS", 15.0, minimum=1.0),
            host=os.getenv("MCP_HOST", "0.0.0.0").strip() or "0.0.0.0",
            port=_int_env("MCP_PORT", 8001),
        )

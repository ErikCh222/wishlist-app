"""CLI entrypoint running the efli MCP server with Uvicorn on port 8001."""

from __future__ import annotations

import uvicorn

from efli_mcp.config import Settings
from efli_mcp.server import create_app


def main() -> None:
    settings = Settings.from_env()
    app = create_app(settings)
    uvicorn.run(
        app,
        host=settings.host,
        port=settings.port,
        proxy_headers=True,
        forwarded_allow_ips="*",
    )


if __name__ == "__main__":
    main()

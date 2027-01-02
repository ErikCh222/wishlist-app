"""Registration of the 5 efli MCP resources and 3 agent prompts."""

from __future__ import annotations

import json

from fastmcp import FastMCP

from efli_mcp.auth import get_current_auth
from efli_mcp.client import EfliApiClient
from efli_mcp.config import Settings
from efli_mcp.docs import EFLI_GUIDE_MARKDOWN


def register_resources_and_prompts(
    mcp: FastMCP,
    api: EfliApiClient,
    settings: Settings,
) -> None:
    """Register the 5 resources and 3 prompts on the FastMCP server."""

    # ------------------------------------------------------------------
    # RESOURCES (5)
    # ------------------------------------------------------------------

    @mcp.resource("efli://docs/guide", mime_type="text/markdown")
    async def docs_guide() -> str:
        """Complete Markdown handbook for using the efli MCP server."""
        return EFLI_GUIDE_MARKDOWN

    @mcp.resource("efli://me", mime_type="application/json")
    async def me_resource() -> str:
        """Authenticated user's profile, dashboard stats, PAT tier, and rate limits."""
        auth = get_current_auth()
        profile = await api.get("/users/me/")
        stats = await api.get("/users/me/stats/")
        payload = {
            "profile": profile,
            "stats": stats,
            "pat": {
                "token_id": auth.token_id,
                "token_name": auth.token_name,
                "tier": auth.tier,
                "expires_at": auth.expires_at,
            },
            "rate_limits": {
                "requests_per_minute": settings.rate_limit_per_min,
                "requests_per_hour": settings.rate_limit_per_hour,
            },
        }
        return json.dumps(payload, indent=2)

    @mcp.resource("efli://wishlists", mime_type="application/json")
    async def wishlists_resource() -> str:
        """Summary of the authenticated user's owned and collaborated wishlists."""
        wishlists = await api.get("/lists/", params={"scope": "mine"})
        return json.dumps(wishlists, indent=2)

    @mcp.resource("efli://wishlists/{list_id}", mime_type="application/json")
    async def wishlist_detail_resource(list_id: int) -> str:
        """Full details of a specific wishlist including its items and collaborators."""
        wishlist = await api.get(f"/lists/{list_id}/")
        return json.dumps(wishlist, indent=2)

    @mcp.resource("efli://reservations", mime_type="application/json")
    async def reservations_resource() -> str:
        """All wishlist items currently reserved by the authenticated user."""
        reservations = await api.get("/items/", params={"taken_by": "me"})
        return json.dumps(reservations, indent=2)

    # ------------------------------------------------------------------
    # PROMPTS (3)
    # ------------------------------------------------------------------

    @mcp.prompt()
    def plan_gift_shopping(
        recipient_hint: str = "",
        budget_notes: str = "",
    ) -> str:
        """Plan gift shopping from a friend's or family member's wishlist while respecting Surprise Mode."""
        parts = [
            "Help me plan gift shopping on efli.",
            "1. Use `list_wishlists(scope='all')` and `list_visible_users()` to locate relevant wishlists.",
            "2. Check `efli://reservations` (or `list_my_reservations`) so we know what I have already reserved.",
            "3. Inspect candidate wishlists with `get_wishlist(list_id)`. Highlight unreserved items (`is_taken=false`), keeping Surprise Mode privacy intact.",
            "4. Before calling `reserve_item(item_id)`, confirm my selections with me.",
        ]
        if recipient_hint:
            parts.append(f"Recipient hint: {recipient_hint}")
        if budget_notes:
            parts.append(f"Budget / preferences: {budget_notes}")
        return "\n".join(parts)

    @mcp.prompt()
    def curate_wishlist(
        occasion: str,
        list_id: int | None = None,
    ) -> str:
        """Brainstorm, organize, and bulk-add or refine items for a wishlist."""
        target = (
            f"existing wishlist #{list_id} (inspect it first with `get_wishlist({list_id})`)"
            if list_id is not None
            else "a new wishlist (create it with `create_wishlist`)"
        )
        return (
            f"Help me curate {target} for: {occasion}.\n"
            "1. Propose well-structured items with clear descriptions and optional product links.\n"
            "2. Once I approve the list, use `add_items_bulk` (up to 200 items per call) or `update_items_bulk` "
            "instead of adding/editing items one by one.\n"
            "3. Optionally organize item order with `reorder_items`."
        )

    @mcp.prompt()
    def configure_surprise_sharing(list_id: int) -> str:
        """Review and configure visibility, Surprise Mode, share links, and collaborators for a wishlist."""
        return (
            f"Review sharing and Surprise Mode settings for wishlist #{list_id}.\n"
            f"1. Call `get_wishlist({list_id})` and `get_my_profile()` to inspect current `visibility`, "
            "`item_taken_visibility`, `share_link_enabled`, `collaborators`, and my `profile_visibility`.\n"
            "2. Explain the current setup clearly:\n"
            "   - Surprise Mode (`item_taken_visibility=false`) hides who reserved items from the list owner.\n"
            "   - Public wishlists require `profile_visibility='public'`.\n"
            "   - Share-link rotation is web-only (cannot be done via MCP).\n"
            "3. Ask which settings or collaborators (`viewer` vs `editor`) I want to change, then apply them with `update_wishlist` / `add_collaborator`."
        )

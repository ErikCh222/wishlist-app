"""Registration of the 25 efli MCP tools with PAT tier metadata and ToolAnnotations."""

from __future__ import annotations

from typing import Any, Literal
import uuid

from fastmcp import FastMCP
from fastmcp.exceptions import ToolError
from mcp.types import ToolAnnotations
from pydantic import BaseModel, Field

from efli_mcp.auth import Tier
from efli_mcp.client import EfliApiClient

MAX_BULK_ITEMS = 200


def _parse_uuid(value: str, field_name: str = "user_id") -> str:
    """Strictly validate a UUID string before interpolating it into an API URL path."""
    try:
        return str(uuid.UUID(value.strip()))
    except (ValueError, AttributeError) as exc:
        raise ToolError(f"Invalid {field_name}: must be a valid UUID.") from exc

READ_ANNOTATIONS = ToolAnnotations(
    readOnlyHint=True,
    destructiveHint=False,
    idempotentHint=True,
    openWorldHint=False,
)
CREATE_ANNOTATIONS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=False,
    idempotentHint=False,
    openWorldHint=False,
)
UPDATE_ANNOTATIONS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=False,
    idempotentHint=True,
    openWorldHint=False,
)
DELETE_ANNOTATIONS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=True,
    idempotentHint=False,
    openWorldHint=False,
)

# Authoritative mapping of every registered tool to its required PAT tier.
# Counts: read=7, write=+14 (21 total), delete=+4 (25 total).
TOOL_TIERS: dict[str, Tier] = {
    # read (7)
    "list_wishlists": "read",
    "get_wishlist": "read",
    "list_items": "read",
    "list_my_reservations": "read",
    "get_my_profile": "read",
    "list_visible_users": "read",
    "get_user_connections": "read",
    # write (+14)
    "create_wishlist": "write",
    "update_wishlist": "write",
    "add_item": "write",
    "add_items_bulk": "write",
    "update_item": "write",
    "update_items_bulk": "write",
    "reorder_items": "write",
    "reserve_item": "write",
    "release_item": "write",
    "add_collaborator": "write",
    "join_shared_wishlist": "write",
    "update_my_profile": "write",
    "manage_follow": "write",
    "submit_feedback": "write",
    # delete (+4)
    "delete_wishlist": "delete",
    "delete_item": "delete",
    "delete_items_bulk": "delete",
    "remove_collaborator": "delete",
}


class BulkAddItemInput(BaseModel):
    content: str = Field(..., min_length=1, max_length=1000, description="Item title or description.")
    link: str | None = Field(default=None, max_length=2000, description="Optional http/https product URL.")
    is_completed: bool = Field(default=False, description="Whether the item is marked completed.")
    position: int = Field(default=0, ge=0, description="Sort position within the wishlist.")


class BulkUpdateItemInput(BaseModel):
    id: int = Field(..., gt=0, description="ID of the wishlist item to update.")
    content: str | None = Field(default=None, min_length=1, max_length=1000, description="Updated item text.")
    link: str | None = Field(default=None, max_length=2000, description="Updated http/https URL (empty string clears).")
    is_completed: bool | None = Field(default=None, description="Updated completion status.")
    position: int | None = Field(default=None, ge=0, description="Updated sort position.")


class ReorderItemInput(BaseModel):
    id: int = Field(..., gt=0, description="ID of the item in this wishlist.")
    position: int = Field(..., ge=0, description="New non-negative sort position.")


def register_tools(mcp: FastMCP, api: EfliApiClient) -> None:
    """Register all 25 efli tools on the FastMCP server."""

    # ------------------------------------------------------------------
    # READ TIER (7 tools)
    # ------------------------------------------------------------------

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def list_wishlists(
        scope: Literal["mine", "all"] = "mine",
    ) -> list[dict[str, Any]]:
        """List wishlists visible to you. Use scope='mine' for owned/collaborated lists, or 'all' to also include public lists."""
        params = {"scope": "mine"} if scope == "mine" else None
        return await api.get("/lists/", params=params)

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def get_wishlist(
        list_id: int,
        share_token: str | None = None,
    ) -> dict[str, Any]:
        """Get full details of a wishlist including its items and collaborators. Pass share_token when accessing via a share link."""
        params = {"share_token": share_token} if share_token else None
        return await api.get(f"/lists/{list_id}/", params=params)

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def list_items(
        list_id: int | None = None,
        share_token: str | None = None,
    ) -> list[dict[str, Any]]:
        """List wishlist items accessible to you, optionally filtered by list_id and/or share_token."""
        params: dict[str, Any] = {}
        if list_id is not None:
            params["list"] = list_id
        if share_token:
            params["share_token"] = share_token
        return await api.get("/items/", params=params or None)

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def list_my_reservations() -> list[dict[str, Any]]:
        """List all wishlist items currently reserved (taken) by you across all wishlists."""
        return await api.get("/items/", params={"taken_by": "me"})

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def get_my_profile() -> dict[str, Any]:
        """Get your own efli user profile along with wishlist, reservation, and collaboration counts."""
        profile = await api.get("/users/me/")
        stats = await api.get("/users/me/stats/")
        return {**profile, "stats": stats}

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def list_visible_users() -> list[dict[str, Any]]:
        """List active users visible to you (public profiles and users sharing wishlists with you)."""
        return await api.get("/users/")

    @mcp.tool(annotations=READ_ANNOTATIONS, tags={"tier:read"})
    async def get_user_connections(
        user_id: str,
        kind: Literal["both", "followers", "following"] = "both",
    ) -> dict[str, Any]:
        """Get followers and/or following lists for a visible user (UUID)."""
        parsed_id = _parse_uuid(user_id, "user_id")
        result: dict[str, Any] = {"user_id": parsed_id}
        if kind in ("both", "followers"):
            result["followers"] = await api.get(f"/users/{parsed_id}/followers/")
        if kind in ("both", "following"):
            result["following"] = await api.get(f"/users/{parsed_id}/following/")
        return result

    # ------------------------------------------------------------------
    # WRITE TIER (+14 tools -> 21 total)
    # ------------------------------------------------------------------

    @mcp.tool(annotations=CREATE_ANNOTATIONS, tags={"tier:write"})
    async def create_wishlist(
        title: str,
        description: str = "",
        visibility: Literal["private", "friends", "public"] = "private",
        item_taken_visibility: bool = True,
        share_link_enabled: bool = False,
    ) -> dict[str, Any]:
        """Create a new wishlist. Set item_taken_visibility=False to enable Surprise Mode."""
        payload = {
            "title": title,
            "description": description,
            "visibility": visibility,
            "item_taken_visibility": item_taken_visibility,
            "share_link_enabled": share_link_enabled,
        }
        return await api.post("/lists/", json=payload)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def update_wishlist(
        list_id: int,
        title: str | None = None,
        description: str | None = None,
        visibility: Literal["private", "friends", "public"] | None = None,
        item_taken_visibility: bool | None = None,
        share_link_enabled: bool | None = None,
    ) -> dict[str, Any]:
        """Update metadata, visibility, Surprise Mode, or share-link toggle on a wishlist you own or edit."""
        payload = {
            k: v
            for k, v in {
                "title": title,
                "description": description,
                "visibility": visibility,
                "item_taken_visibility": item_taken_visibility,
                "share_link_enabled": share_link_enabled,
            }.items()
            if v is not None
        }
        if not payload:
            raise ToolError("Provide at least one field to update.")
        return await api.patch(f"/lists/{list_id}/", json=payload)

    @mcp.tool(annotations=CREATE_ANNOTATIONS, tags={"tier:write"})
    async def add_item(
        list_id: int,
        content: str,
        link: str | None = None,
        position: int | None = None,
        is_completed: bool | None = None,
    ) -> dict[str, Any]:
        """Add a single item to a wishlist (prefer add_items_bulk when adding multiple items)."""
        payload: dict[str, Any] = {"content": content}
        if link is not None:
            payload["link"] = link
        if position is not None:
            payload["position"] = position
        if is_completed is not None:
            payload["is_completed"] = is_completed
        return await api.post(f"/lists/{list_id}/add_item/", json=payload)

    @mcp.tool(annotations=CREATE_ANNOTATIONS, tags={"tier:write"})
    async def add_items_bulk(
        list_id: int,
        items: list[BulkAddItemInput],
    ) -> list[dict[str, Any]]:
        """Atomically add 1 to 200 items to a wishlist in a single request (owner or editor only)."""
        if not (1 <= len(items) <= MAX_BULK_ITEMS):
            raise ToolError(f"items must contain between 1 and {MAX_BULK_ITEMS} entries.")
        payload = {"items": [item.model_dump(exclude_none=True) for item in items]}
        return await api.post(f"/lists/{list_id}/bulk_add_items/", json=payload)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def update_item(
        item_id: int,
        content: str | None = None,
        link: str | None = None,
        is_completed: bool | None = None,
        position: int | None = None,
    ) -> dict[str, Any]:
        """Update a single wishlist item (prefer update_items_bulk when updating multiple items)."""
        payload = {
            k: v
            for k, v in {
                "content": content,
                "link": link,
                "is_completed": is_completed,
                "position": position,
            }.items()
            if v is not None
        }
        if not payload:
            raise ToolError("Provide at least one field to update.")
        return await api.patch(f"/items/{item_id}/", json=payload)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def update_items_bulk(
        items: list[BulkUpdateItemInput],
    ) -> list[dict[str, Any]]:
        """Atomically update 1 to 200 items across lists you own or edit (all-or-nothing, unique IDs required)."""
        if not (1 <= len(items) <= MAX_BULK_ITEMS):
            raise ToolError(f"items must contain between 1 and {MAX_BULK_ITEMS} entries.")
        seen: set[int] = set()
        serialized: list[dict[str, Any]] = []
        for entry in items:
            if entry.id in seen:
                raise ToolError(f"Duplicate item id {entry.id} in bulk update.")
            seen.add(entry.id)
            serialized.append(entry.model_dump(exclude_none=True))
        return await api.post("/items/bulk_update/", json={"items": serialized})

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def reorder_items(
        list_id: int,
        items: list[ReorderItemInput],
    ) -> dict[str, Any]:
        """Atomically reorder items within a wishlist by specifying each item's id and new position."""
        if not (1 <= len(items) <= 500):
            raise ToolError("items must contain between 1 and 500 entries.")
        seen: set[int] = set()
        for entry in items:
            if entry.id in seen:
                raise ToolError(f"Duplicate item id {entry.id} in reorder request.")
            seen.add(entry.id)
        return await api.post(
            f"/lists/{list_id}/reorder_items/",
            json={"items": [entry.model_dump() for entry in items]},
        )

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def reserve_item(
        item_id: int,
        share_token: str | None = None,
    ) -> dict[str, Any]:
        """Reserve (claim) an item on a wishlist you can view. Returns 409 conflict if already reserved by someone else."""
        params = {"share_token": share_token} if share_token else None
        return await api.request("POST", f"/items/{item_id}/take/", params=params)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def release_item(
        item_id: int,
        share_token: str | None = None,
    ) -> dict[str, Any]:
        """Release a previously reserved item (allowed for the reserver or the wishlist owner)."""
        params = {"share_token": share_token} if share_token else None
        return await api.request("POST", f"/items/{item_id}/untake/", params=params)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def add_collaborator(
        list_id: int,
        role: Literal["viewer", "editor"] = "viewer",
        user_id: str | None = None,
        user_identifier: str | None = None,
    ) -> dict[str, Any]:
        """Add or update a collaborator (viewer or editor) on a wishlist you own, by user_id (UUID) or user_identifier (email/UUID)."""
        if not user_id and not user_identifier:
            raise ToolError("Provide either user_id or user_identifier (email or UUID).")
        payload: dict[str, Any] = {"role": role}
        if user_id:
            payload["user_id"] = _parse_uuid(user_id, "user_id")
        if user_identifier:
            payload["user_identifier"] = user_identifier
        return await api.post(f"/lists/{list_id}/add_collaborator/", json=payload)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def join_shared_wishlist(token: str) -> dict[str, Any]:
        """Join a shared wishlist as a viewer using its UUID share token."""
        if not token.strip():
            raise ToolError("token is required.")
        return await api.post("/lists/join_via_link/", json={"token": token.strip()})

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def update_my_profile(
        first_name: str | None = None,
        last_name: str | None = None,
        date_of_birth: str | None = None,
        profile_visibility: Literal["public", "friends", "private"] | None = None,
    ) -> dict[str, Any]:
        """Update your profile fields. Setting profile_visibility away from 'public' makes your public wishlists private."""
        payload = {
            k: v
            for k, v in {
                "first_name": first_name,
                "last_name": last_name,
                "date_of_birth": date_of_birth,
                "profile_visibility": profile_visibility,
            }.items()
            if v is not None
        }
        if not payload:
            raise ToolError("Provide at least one profile field to update.")
        return await api.patch("/users/update_profile/", json=payload)

    @mcp.tool(annotations=UPDATE_ANNOTATIONS, tags={"tier:write"})
    async def manage_follow(
        user_id: str,
        action: Literal["follow", "unfollow"],
    ) -> dict[str, Any]:
        """Follow or unfollow another visible user by their UUID."""
        parsed_id = _parse_uuid(user_id, "user_id")
        endpoint = "follow" if action == "follow" else "unfollow"
        return await api.post(f"/users/{parsed_id}/{endpoint}/")

    @mcp.tool(annotations=CREATE_ANNOTATIONS, tags={"tier:write"})
    async def submit_feedback(
        message: str,
        feedback_type: Literal["bug", "feature", "general"] = "general",
    ) -> dict[str, Any]:
        """Submit bug reports, feature requests, or general feedback to the efli team."""
        if not message.strip():
            raise ToolError("Feedback message cannot be empty.")
        return await api.post(
            "/core/feedback/",
            json={"message": message, "feedback_type": feedback_type},
        )

    # ------------------------------------------------------------------
    # DELETE TIER (+4 tools -> 25 total)
    # ------------------------------------------------------------------

    @mcp.tool(annotations=DELETE_ANNOTATIONS, tags={"tier:delete"})
    async def delete_wishlist(list_id: int) -> dict[str, Any]:
        """Permanently delete a wishlist you own and all of its items."""
        await api.delete(f"/lists/{list_id}/")
        return {"deleted": True, "list_id": list_id}

    @mcp.tool(annotations=DELETE_ANNOTATIONS, tags={"tier:delete"})
    async def delete_item(item_id: int) -> dict[str, Any]:
        """Permanently delete a single wishlist item (prefer delete_items_bulk for multiple items)."""
        await api.delete(f"/items/{item_id}/")
        return {"deleted": True, "item_id": item_id}

    @mcp.tool(annotations=DELETE_ANNOTATIONS, tags={"tier:delete"})
    async def delete_items_bulk(item_ids: list[int]) -> dict[str, Any]:
        """Atomically delete 1 to 200 items across lists you own or edit (all-or-nothing, unique positive IDs required)."""
        if not (1 <= len(item_ids) <= MAX_BULK_ITEMS):
            raise ToolError(f"item_ids must contain between 1 and {MAX_BULK_ITEMS} entries.")
        seen: set[int] = set()
        for item_id in item_ids:
            if isinstance(item_id, bool) or item_id <= 0:
                raise ToolError("All item_ids must be positive integers.")
            if item_id in seen:
                raise ToolError(f"Duplicate item id {item_id} in bulk delete.")
            seen.add(item_id)
        return await api.post("/items/bulk_delete/", json={"ids": item_ids})

    @mcp.tool(annotations=DELETE_ANNOTATIONS, tags={"tier:delete"})
    async def remove_collaborator(list_id: int, user_id: str) -> dict[str, Any]:
        """Remove a collaborator (by UUID) from a wishlist you own."""
        parsed_id = _parse_uuid(user_id, "user_id")
        return await api.post(
            f"/lists/{list_id}/remove_collaborator/",
            json={"user_id": parsed_id},
        )

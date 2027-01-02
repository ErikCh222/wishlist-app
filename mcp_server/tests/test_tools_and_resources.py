"""Comprehensive tests for all 25 tools, 5 resources, 3 prompts, and HTTP error translation."""

from __future__ import annotations

import json

import httpx
import pytest
import respx
from fastmcp import Client
from fastmcp.exceptions import ToolError

from efli_mcp.auth import reset_current_auth, set_current_auth
from efli_mcp.config import Settings
from efli_mcp.server import build_mcp_server
from tests.conftest import API_BASE, INTERNAL_SECRET, make_auth_context


OTHER_USER_UUID = "33333333-3333-3333-3333-333333333333"


def _call_result_data(result):
    """Extract parsed JSON payload from a FastMCP CallToolResult."""
    if result.data is not None:
        return result.data
    text = result.content[0].text
    return json.loads(text)


@pytest.mark.asyncio
async def test_all_7_read_tools(test_settings: Settings) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("read"))
    try:
        with respx.mock(assert_all_called=True) as router:
            router.get(f"{API_BASE}/lists/", params={"scope": "mine"}).mock(
                return_value=httpx.Response(200, json=[{"id": 1, "title": "Birthday"}])
            )
            router.get(f"{API_BASE}/lists/1/", params={"share_token": "tok-1"}).mock(
                return_value=httpx.Response(200, json={"id": 1, "title": "Birthday", "items": []})
            )
            router.get(f"{API_BASE}/items/", params={"list": "1"}).mock(
                return_value=httpx.Response(200, json=[{"id": 10, "content": "Book"}])
            )
            router.get(f"{API_BASE}/items/", params={"taken_by": "me"}).mock(
                return_value=httpx.Response(200, json=[{"id": 11, "content": "Mug"}])
            )
            router.get(f"{API_BASE}/users/me/").mock(
                return_value=httpx.Response(200, json={"id": "u1", "email": "alice@example.com"})
            )
            router.get(f"{API_BASE}/users/me/stats/").mock(
                return_value=httpx.Response(200, json={"lists_created": 2, "items_reserved": 1, "collaborations": 0})
            )
            router.get(f"{API_BASE}/users/").mock(
                return_value=httpx.Response(200, json=[{"id": OTHER_USER_UUID, "first_name": "Bob", "last_name": "B"}])
            )
            router.get(f"{API_BASE}/users/{OTHER_USER_UUID}/followers/").mock(
                return_value=httpx.Response(200, json=[{"id": 1}])
            )
            router.get(f"{API_BASE}/users/{OTHER_USER_UUID}/following/").mock(
                return_value=httpx.Response(200, json=[{"id": 2}])
            )

            async with Client(mcp) as client:
                r1 = await client.call_tool("list_wishlists", {"scope": "mine"})
                assert _call_result_data(r1) == [{"id": 1, "title": "Birthday"}]

                r2 = await client.call_tool("get_wishlist", {"list_id": 1, "share_token": "tok-1"})
                assert _call_result_data(r2)["id"] == 1

                r3 = await client.call_tool("list_items", {"list_id": 1})
                assert _call_result_data(r3)[0]["id"] == 10

                r4 = await client.call_tool("list_my_reservations", {})
                assert _call_result_data(r4)[0]["id"] == 11

                r5 = await client.call_tool("get_my_profile", {})
                profile_data = _call_result_data(r5)
                assert profile_data["email"] == "alice@example.com"
                assert profile_data["stats"]["lists_created"] == 2

                r6 = await client.call_tool("list_visible_users", {})
                assert _call_result_data(r6)[0]["id"] == OTHER_USER_UUID

                r7 = await client.call_tool("get_user_connections", {"user_id": OTHER_USER_UUID, "kind": "both"})
                conn = _call_result_data(r7)
                assert conn["followers"] == [{"id": 1}]
                assert conn["following"] == [{"id": 2}]
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
async def test_all_14_write_tools(test_settings: Settings) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("write"))
    try:
        with respx.mock(assert_all_called=True) as router:
            router.post(f"{API_BASE}/lists/").mock(
                return_value=httpx.Response(201, json={"id": 5, "title": "Holiday"})
            )
            router.patch(f"{API_BASE}/lists/5/").mock(
                return_value=httpx.Response(200, json={"id": 5, "title": "Holiday 2027"})
            )
            router.post(f"{API_BASE}/lists/5/add_item/").mock(
                return_value=httpx.Response(201, json={"id": 50, "content": "Socks"})
            )
            bulk_add_route = router.post(f"{API_BASE}/lists/5/bulk_add_items/").mock(
                return_value=httpx.Response(201, json=[{"id": 51, "content": "Tea"}, {"id": 52, "content": "Coffee"}])
            )
            router.patch(f"{API_BASE}/items/50/").mock(
                return_value=httpx.Response(200, json={"id": 50, "content": "Wool Socks"})
            )
            bulk_upd_route = router.post(f"{API_BASE}/items/bulk_update/").mock(
                return_value=httpx.Response(200, json=[{"id": 51, "is_completed": True}])
            )
            router.post(f"{API_BASE}/lists/5/reorder_items/").mock(
                return_value=httpx.Response(200, json={"message": "Items reordered successfully"})
            )
            router.post(f"{API_BASE}/items/50/take/").mock(
                return_value=httpx.Response(200, json={"id": 50, "is_taken": True})
            )
            router.post(f"{API_BASE}/items/50/untake/").mock(
                return_value=httpx.Response(200, json={"id": 50, "is_taken": False})
            )
            router.post(f"{API_BASE}/lists/5/add_collaborator/").mock(
                return_value=httpx.Response(201, json={"id": 9, "role": "editor"})
            )
            router.post(f"{API_BASE}/lists/join_via_link/").mock(
                return_value=httpx.Response(200, json={"id": 7, "title": "Friend List"})
            )
            router.patch(f"{API_BASE}/users/update_profile/").mock(
                return_value=httpx.Response(200, json={"first_name": "Alicia"})
            )
            router.post(f"{API_BASE}/users/{OTHER_USER_UUID}/follow/").mock(
                return_value=httpx.Response(201, json={"status": "following"})
            )
            router.post(f"{API_BASE}/core/feedback/").mock(
                return_value=httpx.Response(201, json={"id": 3, "feedback_type": "feature"})
            )

            async with Client(mcp) as client:
                assert _call_result_data(await client.call_tool("create_wishlist", {"title": "Holiday"}))["id"] == 5
                assert _call_result_data(await client.call_tool("update_wishlist", {"list_id": 5, "title": "Holiday 2027"}))["title"] == "Holiday 2027"
                assert _call_result_data(await client.call_tool("add_item", {"list_id": 5, "content": "Socks"}))["id"] == 50

                bulk_added = _call_result_data(
                    await client.call_tool(
                        "add_items_bulk",
                        {"list_id": 5, "items": [{"content": "Tea"}, {"content": "Coffee"}]},
                    )
                )
                assert len(bulk_added) == 2
                assert bulk_add_route.calls[0].request.headers["x-mcp-internal-secret"] == INTERNAL_SECRET

                assert _call_result_data(await client.call_tool("update_item", {"item_id": 50, "content": "Wool Socks"}))["content"] == "Wool Socks"

                bulk_updated = _call_result_data(
                    await client.call_tool("update_items_bulk", {"items": [{"id": 51, "is_completed": True}]})
                )
                assert bulk_updated[0]["is_completed"] is True
                assert json.loads(bulk_upd_route.calls[0].request.content)["items"] == [{"id": 51, "is_completed": True}]

                assert "reordered" in _call_result_data(
                    await client.call_tool("reorder_items", {"list_id": 5, "items": [{"id": 50, "position": 0}]})
                )["message"]
                assert _call_result_data(await client.call_tool("reserve_item", {"item_id": 50}))["is_taken"] is True
                assert _call_result_data(await client.call_tool("release_item", {"item_id": 50}))["is_taken"] is False
                assert _call_result_data(
                    await client.call_tool("add_collaborator", {"list_id": 5, "user_identifier": "bob@example.com", "role": "editor"})
                )["role"] == "editor"
                assert _call_result_data(await client.call_tool("join_shared_wishlist", {"token": "uuid-share-token"}))["id"] == 7
                assert _call_result_data(await client.call_tool("update_my_profile", {"first_name": "Alicia"}))["first_name"] == "Alicia"
                assert _call_result_data(await client.call_tool("manage_follow", {"user_id": OTHER_USER_UUID, "action": "follow"}))["status"] == "following"
                assert _call_result_data(await client.call_tool("submit_feedback", {"message": "Love MCP!", "feedback_type": "feature"}))["id"] == 3
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
async def test_all_4_delete_tools(test_settings: Settings) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("delete"))
    try:
        with respx.mock(assert_all_called=True) as router:
            router.delete(f"{API_BASE}/lists/5/").mock(return_value=httpx.Response(204))
            router.delete(f"{API_BASE}/items/50/").mock(return_value=httpx.Response(204))
            bulk_del_route = router.post(f"{API_BASE}/items/bulk_delete/").mock(
                return_value=httpx.Response(200, json={"deleted_count": 2, "deleted_ids": [51, 52]})
            )
            router.post(f"{API_BASE}/lists/5/remove_collaborator/").mock(
                return_value=httpx.Response(200, json={"message": "Collaborator removed"})
            )

            async with Client(mcp) as client:
                assert _call_result_data(await client.call_tool("delete_wishlist", {"list_id": 5})) == {"deleted": True, "list_id": 5}
                assert _call_result_data(await client.call_tool("delete_item", {"item_id": 50})) == {"deleted": True, "item_id": 50}
                del_res = _call_result_data(await client.call_tool("delete_items_bulk", {"item_ids": [51, 52]}))
                assert del_res == {"deleted_count": 2, "deleted_ids": [51, 52]}
                assert json.loads(bulk_del_route.calls[0].request.content) == {"ids": [51, 52]}
                assert _call_result_data(
                    await client.call_tool("remove_collaborator", {"list_id": 5, "user_id": OTHER_USER_UUID})
                )["message"] == "Collaborator removed"
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
async def test_bulk_guards_and_tool_annotations(test_settings: Settings) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("delete"))
    try:
        async with Client(mcp) as client:
            tools = {t.name: t for t in await client.list_tools()}
            assert tools["list_wishlists"].annotations.readOnlyHint is True
            assert tools["list_wishlists"].annotations.destructiveHint is False
            assert tools["create_wishlist"].annotations.readOnlyHint is False
            assert tools["create_wishlist"].annotations.destructiveHint is False
            assert tools["delete_wishlist"].annotations.destructiveHint is True
            assert tools["delete_items_bulk"].annotations.destructiveHint is True

            with pytest.raises(ToolError, match="between 1 and 200"):
                await client.call_tool("add_items_bulk", {"list_id": 1, "items": []})

            with pytest.raises(ToolError, match="between 1 and 200"):
                await client.call_tool(
                    "add_items_bulk",
                    {"list_id": 1, "items": [{"content": f"Item {i}"} for i in range(201)]},
                )

            with pytest.raises(ToolError, match="Duplicate item id"):
                await client.call_tool(
                    "update_items_bulk",
                    {"items": [{"id": 1, "content": "A"}, {"id": 1, "content": "B"}]},
                )

            with pytest.raises(ToolError, match="Duplicate item id"):
                await client.call_tool("delete_items_bulk", {"item_ids": [1, 1]})
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "bad_user_id",
    [
        "../../api/auth/logout#",
        "../me/api-keys/?foo=bar",
        "not-a-uuid",
        "",
    ],
)
async def test_path_traversal_and_invalid_uuid_rejected_before_http(
    test_settings: Settings,
    bad_user_id: str,
) -> None:
    """Regression test: invalid/traversal user_id values raise ToolError without issuing any HTTP request."""
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("delete"))
    try:
        with respx.mock(assert_all_called=True):
            async with Client(mcp) as client:
                with pytest.raises(ToolError, match="valid UUID"):
                    await client.call_tool("get_user_connections", {"user_id": bad_user_id})
                with pytest.raises(ToolError, match="valid UUID"):
                    await client.call_tool("manage_follow", {"user_id": bad_user_id, "action": "follow"})
                with pytest.raises(ToolError, match="valid UUID"):
                    await client.call_tool("remove_collaborator", {"list_id": 1, "user_id": bad_user_id})
                if bad_user_id:
                    with pytest.raises(ToolError, match="valid UUID"):
                        await client.call_tool("add_collaborator", {"list_id": 1, "user_id": bad_user_id})
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
async def test_all_5_resources_and_3_prompts(test_settings: Settings) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("write"))
    try:
        with respx.mock(assert_all_called=True) as router:
            router.get(f"{API_BASE}/users/me/").mock(
                return_value=httpx.Response(200, json={"id": "u1", "email": "alice@example.com"})
            )
            router.get(f"{API_BASE}/users/me/stats/").mock(
                return_value=httpx.Response(200, json={"lists_created": 3, "items_reserved": 2, "collaborations": 1})
            )
            router.get(f"{API_BASE}/lists/", params={"scope": "mine"}).mock(
                return_value=httpx.Response(200, json=[{"id": 1, "title": "My List"}])
            )
            router.get(f"{API_BASE}/lists/1/").mock(
                return_value=httpx.Response(200, json={"id": 1, "title": "My List", "items": []})
            )
            router.get(f"{API_BASE}/items/", params={"taken_by": "me"}).mock(
                return_value=httpx.Response(200, json=[{"id": 99, "content": "Headphones"}])
            )

            async with Client(mcp) as client:
                guide = await client.read_resource("efli://docs/guide")
                assert "Surprise Mode" in guide[0].text
                assert "30 requests/minute" in guide[0].text

                me_res = json.loads((await client.read_resource("efli://me"))[0].text)
                assert me_res["profile"]["email"] == "alice@example.com"
                assert me_res["stats"]["lists_created"] == 3
                assert me_res["pat"]["tier"] == "write"
                assert me_res["rate_limits"]["requests_per_minute"] == 30

                lists_res = json.loads((await client.read_resource("efli://wishlists"))[0].text)
                assert lists_res[0]["title"] == "My List"

                detail_res = json.loads((await client.read_resource("efli://wishlists/1"))[0].text)
                assert detail_res["id"] == 1

                resv_res = json.loads((await client.read_resource("efli://reservations"))[0].text)
                assert resv_res[0]["id"] == 99

                prompts = {p.name for p in await client.list_prompts()}
                assert prompts == {
                    "plan_gift_shopping",
                    "curate_wishlist",
                    "configure_surprise_sharing",
                }

                p1 = await client.get_prompt("plan_gift_shopping", {"recipient_hint": "Mom", "budget_notes": "under 50 EUR"})
                assert "Mom" in p1.messages[0].content.text

                p2 = await client.get_prompt("curate_wishlist", {"occasion": "Housewarming", "list_id": 1})
                assert "add_items_bulk" in p2.messages[0].content.text

                p3 = await client.get_prompt("configure_surprise_sharing", {"list_id": 1})
                assert "Surprise Mode" in p3.messages[0].content.text
    finally:
        reset_current_auth(ctx_token)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("status_code", "body", "headers", "expected_substr"),
    [
        (400, {"visibility": ["Cannot make a list public."]}, {}, "Invalid request: visibility: Cannot make a list public."),
        (401, {"detail": "Invalid token."}, {}, "Authentication failed"),
        (403, {"detail": "Only the list owner can add collaborators."}, {}, "Permission denied: Only the list owner"),
        (404, {"detail": "Not found."}, {}, "Not found: Not found."),
        (409, {"detail": "Item is already reserved."}, {}, "Conflict: Item is already reserved."),
        (429, {"detail": "Throttled"}, {"Retry-After": "42"}, "Rate limit exceeded. Retry after 42s."),
        (500, {"detail": "Boom"}, {}, "efli API error (500)"),
    ],
)
async def test_http_error_translation(
    test_settings: Settings,
    status_code: int,
    body: dict,
    headers: dict,
    expected_substr: str,
) -> None:
    mcp, _, _ = build_mcp_server(test_settings)
    ctx_token = set_current_auth(make_auth_context("read"))
    try:
        with respx.mock(assert_all_called=True) as router:
            router.get(f"{API_BASE}/lists/999/").mock(
                return_value=httpx.Response(status_code, json=body, headers=headers)
            )
            async with Client(mcp) as client:
                with pytest.raises(ToolError, match=expected_substr.replace("(", r"\(").replace(")", r"\)")):
                    await client.call_tool("get_wishlist", {"list_id": 999})
    finally:
        reset_current_auth(ctx_token)

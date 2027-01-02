"""Agent instructions and static documentation handbook for efli MCP."""

SERVER_INSTRUCTIONS = """\
efli MCP Server — manage wishlists, items, reservations, sharing, and social connections.

Key rules:
- Rate limits: 30 requests/minute and 300 requests/hour per Personal Access Token (PAT).
- Prefer bulk tools (add_items_bulk, update_items_bulk, delete_items_bulk; up to 200 items per atomic call) instead of calling single-item tools in a loop.
- Permission tiers: PATs have one of three tiers — read (7 tools), write (21 tools), or delete (25 tools). Only tools permitted by your PAT tier are visible and callable.
- Surprise Mode: when a wishlist has item_taken_visibility=false, the list owner cannot see whether or by whom items are reserved (unless they reserved the item themselves). Respect this privacy rule and never attempt to infer or reveal hidden reservations.
- Public lists require the owner's profile_visibility to be 'public'.
- Web-only actions (not available via MCP): account deletion, password changes, share-link token rotation, sign-in/registration, and PAT management. Direct the user to the efli web app for these.
- Read the resource `efli://docs/guide` for the complete reference on workflows, schemas, and roles.
"""

EFLI_GUIDE_MARKDOWN = """\
# efli MCP Guide

Welcome to the **efli** (wishlist-app) hosted MCP server. This guide summarizes permissions, rate limits, workflows, and domain rules.

## 1. Authentication & Permission Tiers

Every request authenticates with a user-scoped Personal Access Token (`Authorization: Bearer efli_pat_...`).
Each PAT is assigned one of three tiers when created in the efli web app:

| Tier | Visible Tools | Capabilities |
|------|---------------|--------------|
| `read` | 7 | Browse wishlists, items, your reservations, your profile, visible users, and followers/following. |
| `write` | 21 | Everything in `read`, plus creating/updating wishlists & items (including bulk add/update), reordering, reserving/releasing items, adding collaborators, joining shared wishlists, updating your profile, following/unfollowing, and submitting feedback. |
| `delete` | 25 | Everything in `write`, plus deleting wishlists, deleting items (single or bulk), and removing collaborators. |

Only tools allowed by your token's tier appear in `tools/list`. Calling a tool above your tier returns a permission error.

## 2. Rate Limits & Bulk Operations

- **Per-PAT limits**: **30 requests/minute** and **300 requests/hour** (HTTP 429 with `Retry-After` if exceeded).
- **Prefer bulk tools** whenever modifying multiple items:
  - `add_items_bulk(list_id, items)` — add 1–200 items in one atomic request.
  - `update_items_bulk(items)` — update 1–200 items (content, link, is_completed, position) atomically across lists you own/edit.
  - `delete_items_bulk(item_ids)` — delete 1–200 items atomically (`delete` tier required).
  - `reorder_items(list_id, items)` — update item positions atomically.
- Bulk mutations are **all-or-nothing**: if any item ID is invalid, duplicated, or unauthorized, no changes are applied.

## 3. Visibility, Sharing & Collaboration

- **List visibility**: `private` (default), `friends`, or `public`.
  - A list can only be set to `public` if the owner's `profile_visibility` is also `public`.
  - Changing your `profile_visibility` away from `public` automatically switches your `public` lists to `private`.
- **Share links**: Set `share_link_enabled=true` on a wishlist to generate a UUID `share_token` (visible only to owners and editors). Anyone with the token can inspect or join via `join_shared_wishlist(token)` (joining adds them as a `viewer`).
- **Collaborator roles**:
  - `owner`: full control (edit, delete, manage collaborators, release any reservation).
  - `editor`: can edit wishlist metadata and add/update/reorder/delete items.
  - `viewer`: read-only access + can reserve/release their own item reservations.

## 4. Surprise Mode (`item_taken_visibility`)

When `item_taken_visibility` is `false` (Surprise Mode):
- **List owner**: sees `is_taken: false` and `taken_by: null` for items reserved by others, keeping gifts a surprise.
- **Other viewers/editors**: see `is_taken: true` (so they don't buy duplicates) while `taken_by` stays hidden (`null`) unless they are the reserver.
- **Reserver**: always sees their own reservation (`is_taken: true`, `taken_by: <self>`) and can view all their reservations via `list_my_reservations` or `efli://reservations`.

## 5. Web-Only Boundaries (Not Available via MCP)

For security, the following actions are intentionally excluded from MCP and must be performed in the efli web app:
- Creating, listing, or revoking Personal Access Tokens (PATs)
- Rotating a wishlist's share link token
- Changing passwords or managing OAuth connections
- Deleting an account

## 6. Available Resources & Prompts

- **Resources**: `efli://docs/guide`, `efli://me`, `efli://wishlists`, `efli://wishlists/{list_id}`, `efli://reservations`
- **Prompts**: `plan_gift_shopping`, `curate_wishlist`, `configure_surprise_sharing`
"""

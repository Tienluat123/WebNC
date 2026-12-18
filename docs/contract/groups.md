# Groups API contract — version 1

Endpoints: `POST /groups`, `GET /groups`, `GET /groups/:groupId`,
`POST /groups/:groupId/join`, `PATCH /groups/:groupId/members/:userId/cap`,
`PATCH /groups/:groupId/members/:userId/interests`.

Account interests are also available independently of groups through authenticated
`GET /profile` and `PATCH /profile` with `{ "interests": string[] }`. The backend
uses the authenticated user from the token; there is no user selector in the
request body or URL. New group memberships copy these interests as their initial
group interests.

Status: adopted 2026-12-02 for PA3 prototype implementation; own interests added
2026-12-15 for PA4.
Sources: PA3 rubric (mục 1 — groups, invite link, total, self-cap; mục 3 — draft
privacy), project brief section 4, and
[`docs/contract/endpoint.md`](endpoint.md) conventions.

## 1. Conventions

- Conventions from `endpoint.md` section 1 apply (UTF-8 JSON, slug format,
  integer VND, RFC 3339 timestamps, opaque IDs).
- All operations require authentication. An `Authorization: Bearer <jwt>`
  header with a valid Supabase JWT is required. Missing or invalid tokens return
  401 before any other check.
- `userId` values are Supabase Auth UUIDs. They are never returned in API
  responses and never sent to the model. `memberRef` is the opaque per-group
  alias used in plan JSON and tool calls.
- Amounts are integer VND from 0 to 2147483647, matching PostgreSQL integer columns.
- Groups, caps and interests persist in PostgreSQL through the backend-only `DATABASE_URL`.
  Database failure returns 503 without connection details.
- Request bodies are JSON (`Content-Type: application/json`). A missing or
  unparseable body returns 400 validation.

## 2. Errors

All application errors follow the problem shape from `endpoint.md` section 2
(`type`, `title`, `status`, `detail`; `errors` array for validation only).

| Type                     | Status | Title           | Condition                                                                                    |
| ------------------------ | -----: | --------------- | -------------------------------------------------------------------------------------------- |
| `/problems/unauthorized` |    401 | Unauthorized    | Missing or invalid Bearer token.                                                             |
| `/problems/validation`   |    400 | Invalid request | Malformed body, missing required field, or field value outside the allowed range.            |
| `/problems/forbidden`    |    403 | Forbidden       | Authenticated user is not a member of the group, or is trying to modify another user's data. |
| `/problems/not-found`    |    404 | Not found       | The group or invite token does not exist.                                                    |
| `/problems/conflict`     |    409 | Conflict        | The user is already a member of the group.                                                   |
| `/problems/internal`     |    500 | Internal error  | Unexpected failure. `detail` is always `The request could not be completed.`                 |

## 3. Resources

### GroupView

Returned by the create, list, fetch and join operations on success. Never includes `userId` values.

| Field            | Type and rule                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| `selfMemberRef`  | The `memberRef` of the signed-in user in this group.                                                  |
| `selfInterests`  | The signed-in user's own interests, an array of strings. Other members' interests are never returned. |
| `id`             | Group ID.                                                                                             |
| `totalBudgetVnd` | Non-negative integer VND. Shared ceiling for the whole group.                                         |
| `inviteToken`    | Opaque non-empty string. Share as `/join?token=<inviteToken>` to invite new members.                  |
| `members`        | Array of `MemberView`, length ≥ 1, ordered by `joinedAt` ascending.                                   |

`MemberView`:

| Field       | Type and rule                                                                      |
| ----------- | ---------------------------------------------------------------------------------- |
| `memberRef` | Opaque slug alias used in plan JSON. Unique within the group.                      |
| `capVnd`    | Non-negative integer VND. Personal spending cap; must not exceed `totalBudgetVnd`. |

## 4. Endpoints

### POST /groups — create a group

The authenticated user becomes the first member.

**Request body** (required fields):

| Field            | Rule                                              |
| ---------------- | ------------------------------------------------- |
| `totalBudgetVnd` | Non-negative integer.                             |
| `capVnd`         | Non-negative integer. Creator's own spending cap. |

**Response:** 201 with `Content-Type: application/json` and a `GroupView` body.

**Errors:** 400 for missing or invalid fields; 401 if unauthenticated.

---

### GET /groups — list my groups

**Response:** 200 `{ groups: GroupView[] }`, only groups the signed-in user
belongs to. A user with no group gets an empty array. **Errors:** 401, 500.

---

### GET /groups/:groupId — fetch a group

**Auth:** must be a member of the group, else 403.

**Response:** 200 `GroupView`.

**Errors:** 401, 403, 404, 500.

---

### POST /groups/:groupId/join — join via invite link

**Request body:**

| Field         | Rule                                                 |
| ------------- | ---------------------------------------------------- |
| `inviteToken` | Non-empty string matching the group's current token. |

**Response:** 200 `GroupView` (the group the user just joined).

**Errors:**

- 400 if `inviteToken` is missing or not a string.
- 401 if unauthenticated.
- 404 if `inviteToken` does not match any group.
- 409 if the user is already a member of that group.

**Default cap:** `0` (the user may update it with `PATCH …/cap`).

---

### PATCH /groups/:groupId/members/:userId/cap — update own spending cap

A user may only update their own cap. Attempting to update another user's cap
returns 403 regardless of group membership.

**Auth:** `req.auth.userId` must equal `:userId`, else 403.

**Request body:**

| Field    | Rule                  |
| -------- | --------------------- |
| `capVnd` | Non-negative integer. |

**Response:** 200 `{ capVnd: <integer> }`.

**Errors:** 400 for bad body; 401; 403 if `:userId ≠ req.auth.userId` or user is
not a member; 404 if group not found; 500.

---

### PATCH /groups/:groupId/members/:userId/interests — set own interests

Replaces the whole list. A user may only change their own interests.

**Auth:** `req.auth.userId` must equal `:userId`, else 403.

**Request body:**

| Field       | Rule                                                                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `interests` | Array of 0 to 10 strings. Outer spaces are removed; each string must then have 1 to 200 characters, no control character and no email address. |

**Response:** 200 `{ interests: string[] }`, the stored list.

**Errors:** 400 for bad body; 401; 403 if `:userId ≠ req.auth.userId` or user is
not a member; 404 if group not found; 500; 503.

Interests are free text that a member writes, and the agent sends them to the model
under the member's opaque `memberRef`. They are never instructions: caps, totals and
profile access are enforced by backend code whatever the text says. Wording is not
filtered. An email address is refused because email addresses never go to the model.

## 5. Ownership and privacy

- A member sees only their own interests through this API, not those of others.
- A draft plan is not visible to other group members via this API (enforced
  separately in the plans endpoints).
- `userId` values are never included in any response from this API.
- `inviteToken` is visible to authenticated members only. Rotating the token
  invalidates outstanding invite links; this endpoint does not expose a rotation
  operation in PA3.

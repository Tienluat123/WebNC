# AI-LOG — PA3

PA2 history: [docs/pa2/AI-LOG.md](docs/pa2/AI-LOG.md).

## 2026-11-30 — React/Express scaffold

Tool: ChatGPT / Codex.
Changed: added React/TypeScript, the Vite proxy to Express, `npm run dev`, and
frontend build in checks/CI.
Rejected: the Node watch wrapper caused restart loops; removed it and kept Vite
frontend reload with manual backend restart.
Verified: full checks and 35 tests passed; Chrome rendered six synthetic places.
Evidence: [dev runner](scripts/dev.mjs), [Vite config](vite.config.ts).

## 2026-12-01 — Shared schemas and mock data reader

Tool: ChatGPT / Codex.
Changed: added TypeScript types, strict JSON schemas for data/plan/seven tools,
and a shared data reader with 12 synthetic places, travel/weather and four caps.
Tool args reject user/group selectors; model profiles exclude personal identifiers.
Fixed: the new HTTP test clock returned Date instead of milliseconds; corrected
its setup without weakening assertions.
Verified: clean `npm ci`, full checks, 55/55 tests and build passed; Chrome rendered
12 places through the dev proxy.
Evidence: [schemas](backend/src/contracts/schemas.js), [reader](backend/src/data/reader.js),
[tests](backend/test/pa3/), [HTTP test](backend/test/contract/pa3-base.test.js).

DB/Auth integration, agent, cost and the five business-rule validators remain pending.

## 2026-12-01 — Credential exposure in IDE selection

Tool: ChatGPT / Codex.
Detected: the IDE selection sent a DB password and cursor secret into chat context.
Response: rotated the local cursor secret without displaying it; confirmed `.env`
is ignored and untracked. Supabase DB password rotation remains a user action.

## 2026-12-01 — Unify startup and organize feature code

Tool: ChatGPT / Codex.
Changed: shared dev/server bootstrap and HOST config; moved legacy fixtures to
tests and Places UI to its feature folder. Added Supabase local migration config;
test discovery targets `.test.js` files so fixture helpers are not counted as tests.
Verified: full checks, 59/59 tests and build passed; both launchers returned the
same 12 places, Chrome rendered the page, and CLI generated a migration locally.
No cloud schema changes were applied.

## 2026-12-02 — PA3 A2–A4, B1–B4

Tool: Claude Sonnet 4.6 (Claude Code).
Changed:

- A2: `GET /places/:id` + 7 contract tests (commit `1e27d80`).
- A3/A4: UI filter controls + place detail view with opening hours, menu, ticket
  price (commit `3c4a0d4`).
- B1: SQL migrations for groups, group_members, plans with RLS (commit `66fb42a`).
- B2: `createAuthMiddleware(verifyToken)` + `createSupabaseVerifier` (commit `ea4c53f`).
- B3/B4: Groups API — POST /groups, GET /groups/:groupId, POST /groups/:groupId/join,
  PATCH /groups/:groupId/members/:userId/cap (403 for cross-user cap edit);
  `createInMemoryGroupsStore`, `createGroupsService`; 15 contract tests; contract
  doc in `docs/contract/groups.md` written before wiring (commit `9832e79`).
  Verified: `npm run check` passed (88 → 103 tests); `npm run build` clean; frontend
  renders 12 places with filters and detail view on mock data.
  Pending: B5 (UI groups), B6 (Supabase wire-up).

## 2026-12-05 — PA3 B5, B6

Tool: Claude Sonnet 4.6 (Claude Code).
Changed:

- B5: Groups UI — login page, group view with invite link and member cap update;
  Supabase client wired in frontend (commit `008c489`).
- B6: Supabase auth middleware wired into bootstrap; `createSupabaseVerifier` used
  to verify JWTs on group endpoints (commit `7fecb58`).
Verified: `npm run check` passed (88/88 tests), build clean; B5/B6 tested end-to-end
in browser (login → create group → update cap → invite link).
Pending: Group C tasks (agent/model integration, plan validation, confirmations, validator, CLI/eval).

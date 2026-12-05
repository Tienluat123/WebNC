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

## 2026-12-02 — PA3 A2–A4

Tool: Claude Sonnet 4.6 (Claude Code).
Changed:

- A2: `GET /places/:id` + 7 contract tests (commit `1e27d80`).
- A3/A4: UI filter controls + place detail view with opening hours, menu, ticket
  price (commit `3c4a0d4`).
  Verified: `npm run check` passed (88 tests), build clean; Chrome rendered 12 places
  with filters and detail view on mock data.
  Pending: A5 (class dataset).

## 2026-12-05 — PA3 A5

Tool: Claude Sonnet 4.6 (Claude Code).
Changed: `backend/src/data/class-dataset.js` — adapter for the three class-data
JSON files (150 places, 602 menu items, 150×150 travel matrix). Converts district
names to slugs, category underscores to hyphens, caps endMinute at 1440, unrolls
travel matrix to flat pairs. Weather synthetic (30-day, 10% rain). Groups empty.
Bootstrap picks CLASS_DATA_DIR env var; falls back to mock when unset.
contracts/schemas.js: menu minItems 3→1 (product owner spec; existing tests use
mock data with 3+ items and are unaffected). .env.example documents CLASS_DATA_DIR.
Verified: npm run check passed (88/88 tests), build clean (commit `84e82b9`).

## 2026-12-05 — PA3 A5: class dataset in repo

Tool: Claude Sonnet 4.6 (Claude Code).
Changed:

- Moved class dataset (places.json, menu_items.json, travel_time_matrix.json) into
  backend/data/class/ (886 KB total; safe without LFS).
- class-dataset.js: exports CLASS_DATA_DIR constant computed relative to the module
  via import.meta.url so the default path resolves without env vars.
- bootstrap.js: switched default dataReader from mock to createClassDataReader with
  the in-repo path; CLASS_DATA_DIR env var still accepted as override.
- eslint.config.js: added .claude/** to ignores so worktree copies are not linted.
Verified: 66/66 tests pass, npm run check clean, build succeeds.


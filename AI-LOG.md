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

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

## 2026-12-05 — Backend plan validator

Tool: ChatGPT / Codex.
Changed: added the five-rule validator with injected reader/backend cost, strict
plan/session boundaries, overnight weekday carryover and redacted dependency
errors. Each call rereads caps and recomputes cost for reuse by the final Save gate.
Refactored: separated the five rules, shared time/errors and orchestration; split
tests by rule with synthetic helpers. Preserved all original test definitions and
assertions; documented the extra forecast-coverage policy as an implementation choice.
Verified: Node 22.23.2/npm 10.9.8; `npm run check` passed, including 94/94 tests
(35 validator tests) and frontend build after the split; no real model calls.
Integration: Nghi Van's one-item/overnight adapter/schema changes and Ninh's real
cost function remain separate; this change does not register a Save endpoint.

## 2026-12-05 — Private drafts, confirmations and Save API

Tool: ChatGPT / Codex.
Changed: added strict workflow contracts/routes, persisted pin/remove confirmation,
private draft projection, revision checks and final Save validation using its exact
backend cost. Added a service-role Supabase RPC adapter and atomic Save migration;
auth/store/cost must be injected, with no mock application fallback.
Verified: `npm run check` passed, 120/120 tests (22 new HTTP contract tests and four
store tests), plus build. PostgreSQL 14.20 synthetic probes passed RPC permissions,
CAS/replay, two competing DB connections creating one final row, and rollback after
a forced post-insert error. No model calls or shared Supabase changes.
Scope cleanup: removed the DB/RPC prototype and its four adapter tests after
checking the task split; retained Luat's 35 validator and 22 HTTP contract tests.
Reverified: `npm run check` passed, 116/116 tests and build after removal.
Readability: reordered service actions before helpers, renamed three helpers and
added short descriptions; 116/116 tests and full checks passed.
Pending: Nghi Van's persistent store, real auth/reader/cost and confirmation UI.

## 2026-12-07 — Planner confirmation UI

Tool: ChatGPT / Codex.
Changed: added candidate pin/remove confirmation, manual schedule/item editing,
backend spending review, validation errors and final Save. Scheduler callback runs
only after candidate confirmation; user/group changes reset private UI state.
Added typed/schema-validated API client, group API dev proxy and direct TypeScript
client tests under Node 22; no new dependencies or application auth/storage mocks.
Verified: `npm run check` passed, 119/119 tests and build, including three client
HTTP tests. Chrome with synthetic auth/reader/cost/scheduler passed both gates,
dirty-edit blocking, late cap rejection, private-draft denial, creator reload,
tab retention, repeated Save, member read and logout reset. Inspected desktop and
390px mobile screenshots; no horizontal overflow. No real model or cloud calls.
Pending: wire Nghi Van's real auth/detail/reader/store and Ninh's cost/agent.

## 2026-12-07 — Trim validator tests

Tool: ChatGPT / Codex.
Changed: removed six redundant or internal-detail validator cases; retained all
five business rules, overnight/week rollover and HTTP workflow coverage. No
application code or remaining assertions changed.
Verified: baseline 119/119 tests passed; after pruning, `npm run check` passed
with 113/113 tests and frontend build.

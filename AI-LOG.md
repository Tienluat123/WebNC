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

## 2026-12-07 — PA3 backend toolset

Tool: ChatGPT / Codex.
Changed: added the seven backend tools in `backend/src/tools/index.js` using the
shared schemas and data reader. The toolset projects public profiles/place
summaries, applies AND filters, computes VND costs in backend code, and validates
existence, opening hours, travel gaps, budgets and rain thresholds without
exposing user/group identifiers to the model.
Verified: `npm run lint`, `npm run typecheck`, `npm test` (59/59), and a direct
smoke run calling all seven tools against the mock reader passed. `npm ci` emitted
an environment warning because the installed runtime is Node 24.12.0 while the
repository requires Node 22.x; no package or lockfile changes were made.

## 2026-12-07 — PA3 bounded agent

Tool: ChatGPT / Codex.
Changed: added the bounded agent loop and backend Gemini REST adapter in
`backend/src/agent/`. The agent uses the seven tools, validates model plans,
requires candidate review before scheduling, enforces 8–12 scored candidates,
restricts scheduling to confirmed candidates, runs backend cost/validation, and
enforces 2 repair rounds, 12 tool calls and 90 seconds. Added fake-model tests;
no real model or network call is used by tests. Added empty Gemini environment
variables to `.env.example`.
Verified: `npm run lint`, `npm run typecheck`, and `npm test` passed with 64/64
tests. A real Gemini smoke run reached `gemini-3.5-flash-lite`, executed three
tool calls and returned candidate-review state without a plan; no credential or
provider response was written to the repository.

## 2026-12-07 — Plan confirmation and idempotent Save API

Tool: ChatGPT / Codex.
Changed: added owner-private draft APIs for candidate pin/remove/confirm and
schedule review, final backend validation before Save, group-only access to
saved plans, and duplicate Save protection. Added HTTP contracts and tests for
the complete confirmation-to-Save flow.
Verified: `npm test` passed with 74/74 tests, including invalid-save rule
details, draft privacy, group sharing after Save and repeated Save behavior.
Missing by design: the agent is not yet wired to an HTTP confirmation/Save API;
Supabase/Auth, the dedicated cost/validator modules, CLI/eval runner, shared
class dataset, deployment and real-run report are still separate PA3 work.
Follow-up: corrected the shared budget rule to enforce the lowest group cap before
the final 64-test verification.

## 2026-12-07 — Cost module and PA3 evaluation CLI

Tool: ChatGPT / Codex.
Changed: extracted checked-data cost calculation into `backend/src/cost/` and
added a JSONL evaluator CLI that loads class data/weather, passes only public
requests to the agent, and writes `plans.jsonl` and `tool-log.jsonl`.
Verified: focused cost/CLI tests, lint, typecheck, and frontend build passed
after the implementation. The repository-wide format check still reports
pre-existing formatting failures outside the changed files. Real model
evaluation artifacts are not claimed here.

## 2026-12-07 — Supabase Auth boundary and validator extraction

Tool: ChatGPT / Codex.
Changed: added the backend Supabase Auth REST adapter and signup/signin/me/signout
routes using `SUPABASE_URL` and `SUPABASE_ANON_KEY`; kept `/places` public and
rejected service-role keys. Moved the five plan rules into `backend/src/validator/`
and kept `validate_plan` as the schema-checked tool boundary.
Verified: `npm test` passed with 72/72 tests, and lint, typecheck and frontend
build passed. Auth provider requests use mocked fetch tests; no password, token
or provider response was written to the repository.

## 2026-12-07 — PA3 Gemini cost measurement

Tool: Node.js measurement wrapper around the backend Gemini adapter, using the
PA3 class dataset and a synthetic request with no personal data.
Changed: measured provider `usageMetadata` without storing the model response.
Model: Google Gemini `gemini-3.5-flash-lite`; dataset version:
`class-data-2026-11-24`.
Verified: one real run made 3 Gemini requests and 4 backend tool calls in
8.694 seconds. Usage was 10,902 input tokens and 255 output tokens, for
11,157 total tokens. At the standard paid-tier rates of $0.30 per million input
tokens and $2.50 per million output tokens, the equivalent cost was
USD 0.00390810; actual billed cost was USD 0 because the configured project is
Free tier with no linked billing account.
Rejected: this is not claimed as a completed plan cost. The run stopped at
`candidate-review-required` before producing a plan, cost result or validation
result. A completed-plan measurement must be recorded after the agent returns
a valid schedule.
Pricing source: <https://ai.google.dev/gemini-api/docs/pricing>.

## 2026-12-07 — Offline verification of agent limits and cost/CLI modules

Tool: Node.js test runner with fake models; no provider or network call.
Changed: added explicit tests for the exact two-repair ceiling and the
90-second timeout warning in `backend/test/pa3/agent.test.js`.
Verified: focused PA3 agent/cost/CLI tests passed 12/12. The full `npm test`
suite passed 76/76, including CLI JSONL artifact generation and checked backend
cost calculation. The timeout test confirms that a run stopped at the deadline
returns `limited` with the 90-second warning; the repair test confirms exactly
two repair rounds before stopping.
Rejected: no changes were made to the model, evaluator data, validators or
provider behavior to obtain these results.

## 2026-12-07 — Real PA3 CLI plan and cost measurement

Tool: PA3 CLI with the backend Gemini adapter and the class dataset.
Changed: corrected the Gemini adapter to disable function calling for the
candidate-review text step and strengthened the exact candidate JSON prompt;
the agent retries one invalid candidate review before scheduling.
Verified: `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd test` passed
with 76/76 tests. A real CLI run reached `ready-to-save` on dataset version
`class-data-2026-11-24`; backend validation passed, with 12 tool calls and a
210,000 VND plan in `eval-output/ninh-real-2026-12-07-complete-4/plans.jsonl`.
A separate completed real run measured 6 provider requests, 16,950 input
tokens, 745 output tokens, 17,695 total tokens, and a paid-tier equivalent of
USD 0.00694750; its backend plan cost was 0 VND and validation passed.
No names, email addresses, API keys or model responses were written to the
repository.

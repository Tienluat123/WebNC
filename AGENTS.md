# Repository rules — AI Travel Planner

Rules for every assistant working in this repository. Record significant technical
changes, real incidents and verification results in [AI-LOG.md](AI-LOG.md). Keep
entries short; omit routine documentation, task-assignment and scheduling edits.

## Stack

- Frontend: React with TypeScript, built with Vite.
- Backend: Express on Node.js.
- Runtime: Node.js 22.23.2 and npm 10.9.8. Use `.nvmrc`, `package.json` and
  `package-lock.json` as the setup source of truth; use the same runtime locally and in CI.
- Checks: ESLint, Prettier, TypeScript (`tsc`) and Node's `node:test`.
- PA3 database/auth: PostgreSQL hosted on Supabase, with Supabase Auth, selected by
  the user. Express remains responsible for application authorization and Save validation.
- The model provider/model is Google Gemini `gemini-3.5-flash-lite`; no model key
  or real model call belongs in browser code or unit/contract tests.
- The current PA2 endpoint is `GET /places`. It uses synthetic public catalogue data;
  it is not evidence that real places are checked or owned. Contract behavior is
  defined in `docs/contract/endpoint.md`.

## Commands

- Setup: `npm ci`
- Local frontend + API: `npm run dev`
- Frontend build: `npm run build`
- Lint: `npm run lint`
- Format check: `npm run format:check`
- Type check: `npm run typecheck`
- Tests: `npm test`
- All checks: `npm run check`
- Start the server: `npm start`

Keep these commands identical in `package.json`, the root README and CI. Run
`npm run check` (it includes `npm run format:check`) before every commit you push;
CI runs the same checks and frontend build; a format failure blocks the merge. Do not change
tests, fixtures or validators solely to make a failing check pass.

## Conventions

- Keep frontend code under `frontend/` and backend code under `backend/`; place
  backend tests under `backend/test/`.
- Keep backend contract tests under `backend/test/contract/` and exercise the HTTP
  boundary, not only internal helpers. Verify status, media type, JSON/problem schema,
  public fields, ownership-independent behavior, filters, paging and cursor errors.
- `GET /places` contract tests must cover public success, public-field projection,
  AND-combined filters, unknown or repeated parameters, private-selector rejection,
  cursor binding and expiry, 500 redaction and the absence of write behavior.
- Run `npm test` after changing `GET /places`, its contract or its contract tests.
  Record actual pass/fail evidence in `AI-LOG.md`; do not claim a test pass before
  running the command.
- Use TypeScript types and schema validation for model-facing JSON and API
  boundaries. Return explicit, structured errors; do not silently fall back.
- For `GET /places`, preserve the adopted public-catalogue ownership policy: anonymous
  and signed-in requests receive the same public result. Reject `userId`, `ownerId`,
  `groupId` and other unknown query parameters. Never project owner email or private
  catalogue metadata into `PlaceSummary`.
- Combine place filters with AND semantics. Preserve cursor binding, catalogue revision,
  evaluation time and 24-hour expiry. Do not silently switch revisions or trim/case-fold
  query values.
- The model may access place and profile data only through the seven backend JSON
  tools. Money calculations and plan validation must remain plain backend code.
- Keep both user confirmations: candidate review before scheduling and schedule/
  spending review before Save. The backend must validate once more before sharing.
- Keep model keys in the backend, and never send names or email addresses to the
  model.
- Document endpoint changes in `docs/contract/`, including errors, ownership,
  paging or idempotency where applicable, and update contract tests in the same
  change.
  Permission policy: [docs/pa2/PERMISSIONS.md](docs/pa2/PERMISSIONS.md), in three
  tiers: Allowed, Ask first, Never. Assistants must follow those tiers within the
  user's authorized task.

Rules that trace to something that actually went wrong:

- "Run `npm run check` before every commit you push" (Commands). Commit
  [`868f505`](https://github.com/Tienluat123/WebNC/commit/868f505) was pushed with a
  formatting error in `package.json`; the required `format:check` step failed
  ([run](https://github.com/Tienluat123/WebNC/actions/runs/44906808477)) and blocked
  PR #1 until [`2b3c61c`](https://github.com/Tienluat123/WebNC/commit/2b3c61c)
  restored the formatting.
- "Run `npm test` after changing `GET /places`" and "Document endpoint changes in
  `docs/contract/` ... and update contract tests in the same change" (Conventions).
  Commit [`297d44d`](https://github.com/Tienluat123/WebNC/commit/297d44d) changed the
  success status from 200 to 201 without touching the contract, and the contract
  tests failed; [`531967f`](https://github.com/Tienluat123/WebNC/commit/531967f)
  restored the contracted status. Full PA2 record in [docs/pa2/AI-LOG.md](docs/pa2/AI-LOG.md).

## Never

- No model key in the browser bundle.
- No real model call in unit tests.
- Never edit a test, eval data or a validator rule just to make a check pass.
- Never share a schedule before the user presses Save and the backend validator
  passes.
- Never let the model calculate money, bypass the tool boundary, or use
  unverified places in a schedule.
- Never send names or email addresses to the model.
- Never edit `eval.mjs` or the published place data; keep both byte-for-byte as
  published.
- Never let a tool take the user, member or group from the model's arguments;
  tools read them from the backend session only.
- Never write `toolCalls` or `seconds` in `plans.jsonl` that differ from the
  tool log, and never let a limit warning be the only guard: a limited draft is
  never shared.

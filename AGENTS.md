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
- `GET /places` serves the class's 150 checked places (`backend/data/class/`); tests use
  synthetic data. Contract behavior is defined in `docs/contract/endpoint.md`.

## Commands

- Setup: `npm ci`
- Local frontend + API: `npm run dev`
- Frontend build: `npm run build`
- Lint: `npm run lint`
- Format check: `npm run format:check`
- Type check: `npm run typecheck`
- Tests: `npm test`
- Published eval files unchanged: `npm run check:protected`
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

- PA4 branches: one per issue from the latest `main`, named `pa4/<issue>-<short-slug>`,
  merged by PR with a merge commit. Full rules: [docs/pa4/README.md](docs/pa4/README.md).
- PA5 branches: the same rules, named `pa5/<issue>-<short-slug>`. Plan and owners:
  [docs/pa5/README.md](docs/pa5/README.md). Never commit `ACCESS.md`; never log keys,
  names, emails or prompts.

Rules that trace to something that actually went wrong in PA3 (details in
[docs/pa3/AI-LOG.md](docs/pa3/AI-LOG.md)):

- The request owns each day's date, start place and hours; the backend writes them
  back over the model's plan. In a dev-set run the model started d07 at p014 instead
  of p016 and the command still called the plan ready
  ([`ef2fc42`](https://github.com/Tienluat123/WebNC/commit/ef2fc42), [`b76a6a5`](https://github.com/Tienluat123/WebNC/commit/b76a6a5)).
- Reserve tool calls for `validate_plan` and `compute_cost` before reading menus.
  The model spent its calls on menus and returned no plan
  ([`f421c2d`](https://github.com/Tienluat123/WebNC/commit/f421c2d), [`ea7b121`](https://github.com/Tienluat123/WebNC/commit/ea7b121)).
- Money rules follow the published `eval.mjs`, not our own reading. Our cost code
  added the listed ticket price on top of the chosen items.
- Every refused schedule names the rule it breaks. An invented place was refused with
  a 409 that named none ([`b082466`](https://github.com/Tienluat123/WebNC/commit/b082466)).
- Never open or select `.env` content in a chat with an assistant. An IDE selection
  sent a database password and the cursor secret into the chat.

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
  published. CI compares their hashes (`scripts/check-protected.mjs`) and also fails a PR
  that edits or deletes an old test. Never add the `test-change-approved` label yourself:
  a member other than the PR author decides.
- Never let a tool take the user, member or group from the model's arguments;
  tools read them from the backend session only.
- Never write `toolCalls` or `seconds` in `plans.jsonl` that differ from the
  tool log, and never let a limit warning be the only guard: a limited draft is
  never shared.

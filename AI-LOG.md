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

## 2026-12-07 — Integrate class data, groups and PostgreSQL storage

Tool: ChatGPT / Codex.
Changed: created `luat/pa3-integration`, preserved Luat's work in a local commit
and combined Nghi Van's places/auth branches. Fixed one-item menu projection,
late closing hours and previous-weekday openNow; the client loads both catalogue
pages. Connected Groups context to the planner without retaining another user's
selection. Added pg-backed group/draft stores and a transaction for final Save;
normalized cost property order after JSONB round trips.
Verified: `npm run check` passed, 144/144 tests and build. Two added HTTP regression
cases cover the actual 150-place dataset and overnight carryover; an existing
Save test now covers reordered JSON keys. Dataset files remain byte-identical.
PostgreSQL 17.7 probes passed cap persistence, private draft denial, forced
rollback, simultaneous Save creating one row, restart and saved member access.
Chrome passed class menu/context/edit/review/Save/reload/logout on a 390px screen
with a local Auth fixture and injected test-only cost; no production cost fallback.
Applied migrations 20261201000000 and 20261207000000 to the configured Supabase
project after checking its identity and empty app schema. Verified all four app
tables; Auth user count stayed unchanged. No test accounts or plans were added
in cloud. Browser table writes are revoked; Express remains the Save gate.
Pending: Ninh's real cost/agent (review/Save returns 503 until supplied); the class
adapter still uses synthetic weather and needs a real/file forecast integration.

## 2026-12-07 — UI cleanup and visual refresh

Tool: ChatGPT / Codex.
Changed: unified navigation, controls and light green styling; moved place/group
layouts into feature CSS and removed duplicate navigation rules and an unused
filter ref. Added Vietnamese filter choices from the catalogue, result counts,
clearer candidate/spending states and responsive group/member presentation.
Verified: `npm run check` passed, 144/144 tests and build; no tests were added or
removed. Chrome passed filtering/reset, one-item details, group context, pin/remove,
both confirmations, unavailable-cost messaging, Save/reload and logout using
temporary PostgreSQL, local Auth and injected test-only cost. Inspected desktop
and 390px screenshots; no horizontal overflow. Backend/API/DB behavior unchanged.

## 2026-12-07 — Interactive map and day timeline

Tool: ChatGPT / Codex.
Changed: added optional public coordinates/address/visit duration and a directed
travel-time endpoint with strict public projection. Added Leaflet/OSM map selection,
manual proposal curation, day tabs, stop insertion, keyboard/drag reordering and
linked saved-plan maps. Planner code loads on first tab opening. Anonymous public
selections survive sign-in; leaving an authenticated identity clears private state.
Fixed: a zoom-animation callback outlived a removed map; disabled zoom transitions
and guarded map/resize cleanup. No unhandled browser exceptions on recheck.
Verified: `npm run check` passed, 146/146 tests and build; two added HTTP contract
cases cover metadata and directed travel errors. Chrome with live basemap tiles
passed curation/pins, both confirmations, actual matrix leg times, two-day editing,
both reorder controls, unavailable cost, Save/reload, mobile panels, logout and
blocked-tile feedback using temporary PostgreSQL and local Auth/cost fixtures.
Dataset bytes remain unchanged. No model calls or cloud test writes. Real cost/
agent and real/file weather integration remain pending.

## 2026-12-07 — Keep map navigation around HCMC

Tool: ChatGPT / Codex.
Changed: bounded map panning around the class HCMC locations, limited zoom to
9–19 and disabled repeated world tiles. Reset now frames the active day/selection
instead of every catalogue location; selected markers survive search filters.
Verified: `npm run check` passed, 146/146 tests and build. Chrome passed repeated
zoom-out, an attempted US view, a large pan, city reset, day/selection framing,
fixed marker size and mobile bounds. No new tests or dependencies.

## 2026-12-07 — Map clusters and category markers

Tool: ChatGPT / Codex.
Changed: grouped unselected points into zoom-dependent count bubbles using
existing Leaflet; selected/pinned/focused/route points remain independent.
Added category SVGs, numbered category badges, a collapsible legend and a
keyboard-accessible chooser for coincident source coordinates.
Verified: `npm run check` passed, 146/146 tests and build. Chrome accounted for
all 150 locations, expanded clusters, checked category icons and selected/pinned
states through filtering, picked coincident places with mouse/Enter and preserved
HCMC bounds and mobile curation without horizontal overflow or runtime exceptions.
No backend, dataset, dependency or test changes.

## 2026-12-07 — Expanded map and quick place actions

Tool: ChatGPT / Codex.
Changed: added viewport expansion with Escape/collapse, modal focus/scroll
management and a collapsible selection strip. Replaced the lower inspector with
a compact map card exposing the existing proposal/current-day action; details
remain collapsible and travel lookup failures stay visible while expanded.
Fixed: map resizing now preserves the center through Leaflet's resize panning.
Verified: `npm run check` passed, 146/146 tests and build. Chrome passed desktop/
390px expansion, same map instance and subpixel center preservation, focus wrap/
restore, Escape, card dismissal, selection/pin/filter retention, active-day
addition, failed travel lookup/retry and unmount cleanup without runtime errors.
Inspected desktop/mobile screenshots with live tiles. No backend, dataset,
dependency or test changes; both confirmation and Save gates remain intact.

## 2026-12-07 — Compact timeline and unscheduled places

Tool: ChatGPT / Codex.
Changed: collapsed stop cards to time/name summaries with one editor open at a
time. Replaced the add-stop dropdown with a collapsible list of selected places
absent from all days, including pin labels and active-day additions that keep
the mobile timeline visible. Removing stops/days restores eligible places.
Verified: `npm run check` passed, 146/146 tests and build. Chrome passed keyboard
expansion, time/menu retention through collapse, arrow/drag reorder, review
payloads, cross-day list membership, stop/day removal and 390px quick additions
without overflow or runtime exceptions. Inspected desktop/mobile screenshots.
No backend, validation, dataset, dependency or test changes.

## 2026-12-07 — Check Ninh's pushed branch

Tool: ChatGPT / Codex.
Verified: isolated export of `origin/pa3/Ninh` at `fde7f9e` passed `npm run
check`, 76/76 tests and build, using existing dependencies and no real model.
Found: a never-resolving fake model still had not returned after 151ms with a
20ms agent deadline; timeout checks do not interrupt an awaited model request.
Cost/tools/agent/CLI and a ready-to-save artifact exist. Auth/plans/validator
overlap the integration branch; the original evaluator report is not present.
No code edits or merge; only this verification record was added.

## 2026-12-07 — Integrate Ninh's agent/cost with private planner flow

Tool: ChatGPT / Codex.
Source: selectively imported cost/tools/agent/CLI, 12 focused tests and historical
run artifacts from Ninh's `fde7f9e`; retained existing Auth/DB/Save and validator.
Changed: wired real cost, explicit authenticated generation after candidate
confirmation, seven-tool access and private reviews/previews with red limit
warnings. Added an aborting whole-run deadline; stalled model/tools now stop,
with the last draft retained. Class menu `kind` prevents double ticket charges
and preserves reduced/free tickets. Optional forecast-file input is wired.
Verified: `npm run check` passed, 166/166 tests and build; eight added regressions
cover hard deadlines, ticket pricing and generation privacy/confirmation/Save.
Chrome with fake model + real cost + temporary PostgreSQL passed pins, generation,
limit/missing-pin previews, provider redaction/retry, manual re-review, mobile and
one-row Save/reload. CLI help passed; dataset bytes and validator rules unchanged.
Restarted local dev; no cloud test writes, real model calls, push or deployment.
Pending: local Gemini key, real/file forecast configuration and original evaluator
report. Imported real-run trip costs precede ticket normalization and remain
historical evidence, not a new integrated evaluator result.

## 2026-12-08 — Scored proposals, live weather and production preparation

Tool: ChatGPT / Codex.
Changed: added private scored proposals (8–12 places, every member, day frame)
and UI, followed by the existing confirmation/schedule/review/Save flow. The
brief-approved fixed-tool fallback and greedy hours/travel placement retain the
shared 12-tool/90-active-second/two-repair limits. Added checked Open-Meteo cache,
required frozen CLI weather, bounded/redacted provider retries and token/input
hash reports. Prepared Render Free same-origin hosting and draft submission docs;
no accounts, deployment, final score, submission tag or ZIP were fabricated.
Incidents: forged backend function-call history failed a real provider request;
replaced it with actual JSON tool outputs, preserving real model signatures.
Real plans crossed museum lunch hours; the greedy placement fixes that without
changing validator rules. Live forecast retrieval initially appeared newer than
the validator clock; snapshot acquisition now precedes that reference clock.
Verified: `npm run check` passed 177/177 tests plus lint/format/types/build.
Chrome with fake model, real cost and temporary PostgreSQL passed scored proposal,
pins/confirmation, generation/limit previews, redaction/recovery, manual re-review,
mobile and idempotent one-row Save/reload. Production-mode loopback smoke passed
root/assets/health/places/auth and `.env` exclusion; configured model key absent
from built files/startup output. A restricted-sandbox rerun denied HTTP listen
(74 EPERM failures); rerunning with loopback access passed all 177. No real
model calls occur in automated tests. The history/working-file secret heuristic
flagged existing mock/doc literals and environment references; PDF extraction is
unavailable, so that audit is incomplete, not a clean full-history claim.
Real Gemini: proposal/schedule with synthetic members passed local Save validation.
Five immutable own requests retain all genuine outputs/errors. Latest batch has
two valid plans and three HTTP 429 failures after bounded retries; observed tokens
compare to USD 0.0450934, not a verified invoice. Earlier batches retain 503/429
and limited results. Classroom dev/eval.mjs, Render login and four controlled
emails are unavailable; public deployment and original re-score remain pending.

## 2026-12-08 — Restore publisher dataset bytes

Restored all three raw JSON files byte-exact from product-owner commit `2d9d136`;
added provenance/hashes and excluded only those raw files from formatting. Prior
local copies omitted source verification/image metadata; menu and matrix parsed
values and operational price/hour fields are unchanged. Confirmed equality with
the publisher checkout; class adapter version remains `class-data-2026-11-24`.

## 2026-12-08 — Organize planner and group service files

Tool: ChatGPT / Codex.
Changed: grouped planner components into candidates/map/schedule/review, keeping
PlannerPage and usePlanner as workflow entry points. Split the map/workspace CSS
by responsibility behind one styles/index.css entry; retained every selector,
media condition and declaration. Moved groups.js to groups/service.js, updated
imports/type references and corrected stale integration/data documentation.
Verified: npm run check passed 177/177 existing tests plus lint/format/types/build;
no new tests or dependencies. A temporary Chrome/fake-model/local PostgreSQL
probe passed confirmations, edits, warnings, Save/reload and one-row repeat Save.
Measured style properties matched the baseline in six desktop/mobile states,
including expanded maps (zero differences). Moved planner module bodies match
the originals apart from import paths/CSS entry. No real provider/cloud DB calls.

## 2026-12-10 — Verify committed source before Render setup

Local npm run check stopped at lint on ignored .github/modernize runtime hooks.
A clean git-archive export of 60948ba, using the existing dependencies, passed
npm run check: 177/177 tests plus lint/format/types/build. No real model calls.
The integration branch was absent on GitHub at verification time; no push or
deployment was performed. Local tool runtime files were left untouched.

## 2026-12-10 — Recheck PA3 deployment requirements

Tool: ChatGPT / Codex. Re-read the original PA3 rubric and project brief.
Corrected: README now gives measured per-plan arithmetic: museum-split-hours,
33,551 input + 1,908 output tokens, zero thinking, at recorded comparison rates:
(33551 * 0.30 + 1908 * 2.50) / 1e6 = USD 0.0148353, not a verified invoice.
Deployment instructions now match the rubric's public four-demo-account handoff,
instead of saying Classroom-only credentials. No accounts or access were invented.
Verified: clean committed-source check passed 177/177 tests and build. The secret
heuristic reported only previously inspected mock/doc literals and env references;
PDF extraction remains unavailable, so the audit is incomplete. Original evaluator,
public deployment checks, account handoff and recording remain pending.

## 2026-12-10 — Verify existing PA2 submission and open evidence PRs

Read-only review of the PA2 rubric, PRs #1/#2, remote tag and saved submission ZIP.
Both PRs remain open with successful checks; the rubric requires blocked/red-green
PR evidence and the submission tag, not their merger into main. The ZIP's HEAD,
embedded pa2 tag, remote pa2 tag and branch all resolve to ee94d10. Its history
contains both PRs' red/fix commits and all required root submission files.
Temporary extraction passed npm run check (35/35 tests, existing dependencies).
Tag CI run 45752557910 succeeded on the same SHA; main protection remains enabled.
No PA2 archive, tag, branch, PR or protection was changed. Classroom upload contents
were not accessible, so verification covers the saved ZIP, not the actual upload.

## 2026-12-10 — Public Render deployment verification

Tool: ChatGPT / Codex. GitHub's Render deployment record reports d82445c live at
https://ai-travel-planner-pa3.onrender.com. Updated PA3 access/evidence documents.
Verified on that URL: frontend/health 200, public paging and AND filters, detail
menu/hours, directed travel, private-selector 400, missing-auth 401 and .env 404.
Both deployed JS bundles were checked; the configured Gemini key was not found.
Chrome passed all 150 places, detail/filter, three source credits, login form,
lazy planner, signed-out AI gate and desktop/mobile map expansion with no
horizontal overflow or runtime exceptions. Inspected the mobile screenshot.
No login, account creation, DB write, Save or model call was attempted; authenticated
four-member/group/Save verification remains pending dedicated grading accounts.

## 2026-12-10 — Create and verify the requested four grading accounts

Tool: ChatGPT / Codex. Used the existing authorized Supabase CLI session for only
the configured project, verified against the deployed frontend's project URL.
Created four ordinary synthetic Auth users via Admin createUser with individual
email confirmation and generated separate demo passwords. Prepared their grading
credentials/group link locally in PA3.md. Existing accounts
and global Auth settings were unchanged. No email invitations or model calls.
Created the shared 1,000,000 VND group through deployed Express; other accounts
joined via invite and set self-caps 200k/250k/300k/350k. All four API password
logins and group reads passed; a cross-member cap change returned 403. Chrome
verified all four real UI logins/logouts, shared members/caps, planner context
and desktop/mobile layout without runtime exceptions or horizontal overflow.
Verified ordinary authenticated roles; removed the temporary admin-key file.
Initial CLI key output was not usable for Auth (401); explicit reveal mode was
used only in private process/file data, never printed or committed. No Save or
real-model walkthrough result is claimed from account provisioning.
Automatic approval review rejected pushing the working demo passwords to GitHub:
account creation alone did not authorize exporting credentials and the remote's
access scope had not been established. No credential push occurred; explicit
owner approval is required before publishing the local handoff.

## 2026-12-10 — Keep demo credentials local at the owner's request

Owner declined public credential publication. Moved the demo login details and
group-entry link to .env.pa3-demo-accounts.md (Git-ignored, owner-only file mode).
Removed them from PA3.md and the unpublished handoff commit; the already-pushed
branch was unchanged and no demo credential export occurred. The four users and
their shared group remain active. Public documents now leave private grading
access delivery pending rather than claiming a public account handoff.
Verified: the handoff is ignored with mode 0600; tracked files and 721 blobs
reachable through branches/tags/remotes contain none of these demo credentials
or group-access values. Remote head remains d6de146. Local IDE checkpoint refs
retain private snapshots on this computer; they are outside a normal branch push.
Submission instructions require a fresh full clone to exclude those local objects.

## 2026-12-13 — UI/UX fixes from team review

Tool: Claude Sonnet 5.5 (Claude Code).
Changed: ten listed items on `pa3/ui-fixes`: `openAt` date/time place filter;
`GET /groups` and `GET /groups/:groupId/plans` with "my groups" and shared
schedules; sign-in-then-return and one-link invitations; own/applied cap and
remaining budget; searchable start place and narrow-filter warning; AI waiting,
retry and manual fallback; re-timing with undo and jump-to-violation; consistent
Vietnamese action names; credited Wikimedia photos and open state.
Verified: `npm run check` passed (190/190 at item 12, plus build) on Node 22.18.0,
not the pinned 22.23.2. Browser probe with temporary local PostgreSQL 18 and a
fake local Auth: invite/join, caps, auto-open group, deep link, confirm, manual
schedule, re-time/undo, violation jump, Save, shared list reopen, AI-unavailable
error and no horizontal overflow at 375px. No real model or cloud calls; the
successful AI path and map basemap tiles were not checked.

## 2026-12-14 — AI stop reason

Tool: Claude Sonnet 5.5 (Claude Code).
Incident: the schedule warning listed all three limits at once, and also appeared
when the model returned an unreadable plan without reaching any limit.
Changed: agent results carry `stopReason`; the warning names that one reason.
Verified: `npm run check` passed (191/191 plus build) on Node 22.18.0 with fake
models. No real model call.

## 2026-12-14 — Scheduling ran out of tool calls

Tool: Claude Sonnet 5.5 (Claude Code).
Incident: with eight confirmed places the agent spent the twelve calls on menus and
travel times and returned no checked schedule. A hand-picked selection also gave
the model only place IDs, and the plan format was never written in the prompt.
Changed: two calls kept for validate/cost with a final no-tools reply; re-timing
reads travel times in backend code and keeps chosen start times; hand-picked
selections read profile and places first; plan shape added to the prompt.
Verified: `npm run check` passed (194/194 plus build). Real `gemini-3.5-flash-lite`
trials with a synthetic group: valid 6, 5 and 5 stop days (two hand-picked, one
suggested), 4-5 s each. A date outside the seven-day forecast with outdoor places
stayed invalid. Multi-day trips and the CLI evaluation were not re-run.

## 2026-12-14 — Past dates and a second schedule

Tool: Claude Sonnet 5.5 (Claude Code).
Incident: a plan dated yesterday said outdoor stops must be within seven days,
and after Save the planner offered no way to start another schedule.
Changed: the rain check names a past date separately; "Lập lịch mới" after Save.
The rule's accept/reject result is unchanged.

## 2026-12-14 — Merge UI/UX fixes into integration

Tool: Claude Opus 5.5 (Claude Code).
Changed: merged `pa3/ui-fixes` into `luat/pa3-integration` (`62aae35`); only the
appended AI-LOG entries conflicted and both sides were kept in date order.
Verified: on a clean checkout of `62aae35` with the pinned Node 22.23.2 / npm
10.9.8, `npm run check` passed (lint, format, typecheck, 194/194 tests, build).
In the working copy, lint also read an ignored IDE file under
`.github/modernize/`; that file is not part of the repository or CI.

## 2026-12-14 — Go back from schedule review to choosing places

Tool: Claude Opus 5.5 (Claude Code).
Incident: in a local run against the real backend, the owner reached schedule and
spending review and could not return to choosing places; candidate edits are only
allowed in `candidates`, so the only way out was a new draft and a new model call.
Changed: `POST /:id/reopen` (creator only, `confirmed`/`review` → `candidates`,
schedule/cost/validation cleared) with contract and HTTP tests in the same
commit; "Chọn lại địa điểm" in the planner asks before discarding the schedule.
Scheduling and Save still require a fresh confirmation. Deadline in PA3 docs set
to 15 December after the lecturer's further extension reported by the owner.
Verified: on Node 22.23.2 the reopen contract tests failed before the endpoint
existed and passed after; `npm test` 200/200, typecheck, lint and build passed.
The owner then tried it in a browser on a local production build against the real
backend: cancel kept the schedule, OK returned to choosing places with the
previous selection, and a new confirmation scheduled again.

## 2026-12-14 — Publish the four grading accounts

Tool: Claude Opus 5.5 (Claude Code).
Changed: on the owner's decision, the four synthetic `example.com` demo logins and
the shared-group link moved from the local handoff file into `PA3.md`, as the
rubric requires ("anyone who reads your public repository can use them"). The
group total stays 1,000,000 VND with caps of 200k-350k; no real data is stored.
Reason: keeping them local (2026-12-10) left criterion 1 without the accounts
the marker uses.

## 2026-12-14 — Cost and NO_ITEM follow the class eval

Tool: Claude Opus 5.5 (Claude Code).
Incident: the published `eval.mjs` (2026-12-10) counts only the chosen menu items
and requires every member to choose one at every stop (`NO_ITEM`); our cost
function added `ticketPriceVnd` to members without a ticket item, so its figures
would fail `COST_MISMATCH`, and the validator accepted stops with no items.
Changed: cost no longer adds `ticketPriceVnd`; the existence rule reports a member
with no item at a stop (a free 0 VND item counts). Tests landed first and failed
(2 new), then passed. Seven older validator/contract tests built stops with
`items: []` only to check another rule; under the new rule such a plan is
invalid, so their fixtures now give each member one item. No rule was loosened.
Verified: `npm test` 203/203, typecheck and lint passed on Node 22.23.2.

## 2026-12-14 — Agent command in the class eval format and dev-set run

Tool: Claude Opus 5.5 (Claude Code).
Changed: the published `travel-eval/` bundle is copied byte-exact
(`eval.mjs --check-data`: 150/150, PASS). The dev-set `weather.json` is now
`backend/data/class/weather.json`. `npm run agent` reads the eval request format,
writes `plans.jsonl`/`tool-log.jsonl`/`run-report.json`, and logs every counted
call with the model's own arguments, a refused or malformed call included. Tests
use a fake model and score its files with the original `eval.mjs`.
Incidents, in run order (all real `gemini-3.5-flash-lite` on the 12 requests):

1. Five requests failed with HTTP 429 (per-minute quota). Fixed by a 20 s pause
   between requests, the provider status in the report, and a zero cost line
   for a request with no plan.
2. eval.mjs: 5 plans with violations, 1 over cap. d07 was "ready-to-save" but
   began at p014 instead of the starting point p016 (`TRAVEL_TIME`). The web app
   rejected a changed day frame; the eval command had skipped that guard. Fixed
   with one shared `keepDayFrame` guard, plus tests.
3. With the guard only, 10 of 12 stopped limited: one rejected validate_plan used
   the last calls. Fixed by writing the requested start and window back before
   re-timing (the request owns them). A test failed before the fix and passed after.
4. Committed run (`eval-output/dev-set-2026-12-14`, commit `b76a6a5`): FAIL.
   7 plans with violations (all `EMPTY_DAY`: no plan after the last no-tool
   turn), 0 over a cap, structure 89.9% (the 12 misses are the backend's
   `get_profile {}`), p90 14.6 s, 12 calls at most. USD 0.1834 for 12 requests.
   A separate d01 run on the same commit was valid, so the empty plans vary by
   run. We report this run and do not rerun to choose a better one.

Verified: `npm test` 213/213, typecheck and lint on Node 22.23.2.

## 2026-12-14 — Opening hours on each stop and a compact limit warning

Tool: Claude Opus 5.5 (Claude Code).
Changed: each stop in the schedule review shows its opening hours on the trip
date and turns red when the visit is outside them (display only; Save still
runs the backend validator). The red limit warning now sits on one line with the
draft actions instead of a separate panel that pushed the board down, and the
tool-limit text says the AI used its 12 data look-ups before finishing.
Reason: during deployment testing the owner could not see opening hours while
editing a stop, and the warning panel moved the place selection off screen.
Verified: the `openingOnDate` test failed before the helper existed and passed
after; `npm test` 214/214, typecheck, lint, format and build passed on Node
22.23.2. The owner checked both changes in a browser on a local run.

## 2026-12-14 — Fewer empty plans attempted; committed eval run kept

Tool: Claude Opus 5.5 (Claude Code).
Incident: the committed dev-set run had 7 `EMPTY_DAY` plans. Recorded model
turns showed three causes: (1) after reading many menus the agent had no call
left to re-check its one repair (d03, d07, d08); (2) the model put raw line
breaks inside JSON strings, so a written plan or candidate review was unreadable
(d04, d10); (3) on the last, tool-less turn the model answered with tool calls
and no text.
Changed: `4f751d4` keeps three scheduling calls (validate, one re-check, cost)
instead of two and escapes raw control characters inside JSON strings only;
`758aafe` reads a plan sent as a `validate_plan`/`compute_cost` call on the last
turn, otherwise reminds the model once (a model request, not a tool call). The
greedy-model test now expects 9 menu calls, as the reserve grew by design; new
tests failed first and passed after.
Result: two full real runs after the changes (not committed) gave 4 valid / 8
with violations (one HTTP 503) and 5 valid / 7 with violations. Which requests
fail changes from run to run; the main failure, no plan after the menus, remains.
Rejected: replacing the committed run, which reports the same FAIL; deeper
changes (fewer candidates per schedule, a different scheduling split) are left
for PA4. The committed run stays `eval-output/dev-set-2026-12-14` from `b76a6a5`.
Verified: `npm test` 218/218, typecheck and lint on Node 22.23.2.

## 2026-12-15 — Two-step scheduling so menus no longer use up the calls

Tool: Claude Opus 5.5 (Claude Code).
Incident: after `758aafe` the main failure was still no plan after the menus: in
the open tool loop the model read many menus and its last turn had no readable
plan. Repairs in the same loop asked for tools instead of returning a plan.
Changed: with backend travel times (web app and eval command), scheduling is two
tool-less model turns: the model picks stops and times within the number of menus
still affordable; the backend reads exactly those menus (counted, `by: backend`);
the model then picks items. Repairs are a tool-less turn that sees the checked
plan. An unusable stop choice falls back to the old loop. Two counting tests were
updated because a schedule now takes one more model turn and reads the chosen
stop's menu; two new tests cover the menu bound and the fallback.
Verified: `npm run check` passed (220/220 plus build) on Node 22.18.0. Real
dev-set runs, scored with the unchanged `eval.mjs`: run 1, 9 valid / 3 invalid,
2 over a cap (repair replies unreadable); after the repair change, run 2, 9 valid,
0 over a cap, 3 empty: d05 and d08 were provider HTTP 503 before scheduling and
d04 timed out with three slow provider replies. Neither run is committed.

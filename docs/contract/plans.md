# Plan workflow API — version 1

New PA3 endpoints, separate from the public `GET /places` contract. The workflow
implements candidate confirmation and the final user Save action. Agent/model
execution uses Ninh's backend module through the explicit generation endpoint.

## Authentication and privacy

Base path: `/groups/:groupId/plans`. Every operation requires a valid
`Authorization: Bearer <token>` verified by the backend. `userId` comes only from
that token; the reader must verify membership in the route's group. Model args
never select a user/group. Missing/invalid auth returns 401 before body parsing.

Only the creator may read or modify an unsaved draft, even within the same group.
Missing, wrong-group and another creator's draft IDs all return the same 404.
Once saved, current group members may read the schedule/spending, and any of them
may edit it together through `PUT /:id/shared` (see "Editing a shared schedule").
Nothing else changes a saved record. Responses never include creator IDs or emails.
Every response uses `Cache-Control: no-store`.

PA5 adds an optional server-owned `runId` to views and an authenticated form-open
endpoint. Candidate creation/proposal can bind `X-Run-Id`; subsequent operations
use the stored run. See [planner runs and log privacy](run-events.md).

## Endpoints

All bodies are strict JSON objects: unknown fields, repeated IDs, coercion and
invalid revisions are rejected. No query parameters are accepted. Draft IDs are
UUIDs. `revision` is a positive safe integer, starting at 1.

| Method/path             | Body                                                                                      | Success                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST /propose`         | `{ date, endDate?, startPlaceId, startMinute, endMinute, type?, district?, priceLevel? }` | 201 `{ draft, warning: null }`, or 200 `{ draft: null, warning }` on a limit.  |
| `GET /`                 | None                                                                                      | 200 `{ plans }`: saved schedules of the group, newest first, members only.     |
| `POST /`                | `{ candidatePlaceIds: string[8..12] }`                                                    | 201 private draft; every candidate must be complete and checked.               |
| `GET /:id`              | None                                                                                      | 200 private draft for creator, or saved view for group members.                |
| `PATCH /:id/candidates` | `{ revision, selectedPlaceIds, pinnedPlaceIds }`                                          | 200 updated candidate review.                                                  |
| `POST /:id/confirm`     | `{ revision }`                                                                            | 200 first confirmation; at least one candidate must be selected.               |
| `POST /:id/reopen`      | `{ revision }`                                                                            | 200 back to `candidates`; schedule, cost and validation are cleared.           |
| `PUT /:id/schedule`     | `{ revision, plan }`                                                                      | 200 schedule/spending review, including validation violations.                 |
| `POST /:id/save`        | `{ revision }`                                                                            | 200 saved schedule, after fresh backend validation.                            |
| `POST /:id/generate`    | `{ revision, days }`                                                                      | 200 `{ draft, warning, preview }`; private generation/review only.             |
| `PUT /:id/shared`       | `{ revision, plan }`                                                                      | 200 saved view with the next revision; any group member may edit a saved plan. |

Proposal requires backend model configuration and group membership. The strict
request has an ISO date, an optional ISO `endDate`, 0–1439 start minute, 1–1440 end minute (start < end),
public place ID, optional type/district slugs and price level 1–4. Eligible checked
places must have menu/prices and overlapping opening hours on at least one trip
day. The trip is `date` alone, or every day from `date` to `endDate`; an end
date before the start, or a trip over seven days, is 422. Places open on more of
the days are shortlisted first. The 8–12 proposed places are shared by all the
days, and the twelve-tool-call ceiling still covers proposal and scheduling
together.
Filters combine with AND; fewer than eight matches returns 422. A bounded,
type-diverse shortlist is scored through the seven-tool boundary. The model must
return 8–12 unique places with integer scores 0–10, reasons, exact opaque member
references with scores/reasons for every member, and `timeOfDay` as `morning`,
`afternoon` or `evening`. Invalid model output is 502, never invented scores.
A successful proposal creates a private candidate draft with optional `proposal`
metadata `{ request, candidates }`. It does not confirm or schedule anything.

Candidate IDs are the proposal supplied by the agent/manual client, not arbitrary
place metadata. Selection must be a subset of the proposal; pins must be selected.
Only the candidate phase permits selection changes. A schedule may use selected
places only and must include every pin. No schedule can be submitted before the
first confirmation. Every mutation increments the revision.

Only the creator may reopen a `confirmed` or `review` draft, using its current
revision. The draft returns to `candidates` with the same proposal, selection and
pins; `plan`, `cost` and `validation` become null. Scheduling, review and Save are
then refused (409) until the user confirms again. A `candidates` or saved draft
cannot be reopened (409); another member receives 404 as for any private draft.

Generation accepts 1–14 strict day windows, each with `date`, `startPlaceId`,
`startMinute`, `endMinute` from the shared Plan shape, without `stops` or personal
fields. Only the creator of a `confirmed`/`review` draft may invoke it, using its
current revision. The backend supplies the confirmed selection and pins; the
model reads catalogue/profile/menu/weather through the seven JSON tools.
No model key or tool log is returned to the browser. Missing model configuration
returns 503; provider errors are redacted.

The backend enforces 90 seconds of active pending model/tool runtime, 12 tool-call
attempts and two repair rounds. For AI proposals, backend-only agent state carries
the proposal's consumed budget into scheduling; user review time is excluded.
The brief-approved fallback executes profile/search/menu JSON tools in code, asks
the model to score/frame visits, then greedily fits the chosen visits using
checked opening hours and directed travel. Backend tool calls count toward the
same ceiling. Provider retries are bounded (six attempts per model request) and remain inside the deadline. A usable plan is reviewed by the existing
validator/cost path and stored with a fresh revision; generation never shares it.
Scheduling keeps three of the twelve calls: `validate_plan`, one re-check after a
repair, and `compute_cost`. Travel times used to adjust start times are read by backend code,
like the validator does, and are not model tool calls.
`warning` is null or a message naming why the agent stopped: the 90-second
limit, the 12 tool calls, the 2 repair rounds, or a reply that was not a usable
schedule. `preview` is normally null; a limited draft
that cannot meet selection/pin/day-window requirements is returned as a private
editor preview without changing the stored revision. A limit without any plan
also preserves the existing draft. The UI shows a red warning, treats previews
as unreviewed edits and requires review before Save. Successful generation also
requires the user's explicit Save and fresh backend validation.

The shared `Plan` schema is reused. A schedule update in `confirmed` or `review`
phase stores the edited plan and recomputes validation/cost in backend code.
Invalid business rules may remain in a **private** review draft so the user can
repair them; cost is null when invalid references prevent calculation. Malformed
plan shape is 400 and is not stored. A place ID that does not exist in the checked
data is refused at once with 422 and rule `existence`; a real but unselected
place stays a 409 selection conflict. Neither changes the stored draft.

Save accepts only the last reviewed revision, not a replacement plan, caller
totals or a caller-supplied validation result. It checks selection/pins again,
reruns the same five-rule validator against current reader data/caps/weather and
uses the cost from that validation. Any violation returns 422 without sharing.
If spending changed since review, Save returns 409: update/review the schedule
again before pressing Save. It never silently shares a different spending plan.

## Editing a shared schedule

Who may edit: every current member of the route's group, and only a **saved**
schedule. A draft stays private to its creator and is never opened to others, so
nothing reaches the group before the creator presses Save. Another member's draft
ID, a non-member and a missing ID all return the same 404; a draft the caller
created is 409 (finish it with Save, not this endpoint).

`PUT /:id/shared` takes the strict body `{ revision, plan }`, where `revision` is
the revision the editor last read. The backend, never the browser, then:

1. refuses a stale `revision` with 409 and does **not** store anything. The last
   writer never silently wins; the body is the normal problem object plus
   `current`, the latest saved view (`id`, `revision`, `status`, `plan`, `cost`,
   `savedAt`), so the client can show what the other person changed;
2. checks that every place exists (422, rule `existence`), uses only selected
   places and keeps every pinned place (409);
3. reruns the five-rule validator and cost. Any violation is 422 and the saved
   schedule is untouched, so an edit never shares a schedule that fails a rule;
4. stores the edit with `revision + 1` by compare-and-swap, together with the
   `plans` row. A request that loses the race returns the same 409 with `current`.

Success is 200 with the saved view. The stored `savedAt` records the first Save;
it does not change on later edits. Edits are not idempotent: a repeated request
with the old revision is 409.

When the schedule has a run ID, the check in steps 2–3 and a stored edit are
recorded in that run as `validator_run` and `schedule_edited`, without the
editor's identity; see [run events](run-events.md). A logging failure returns 503
although the edit may already be stored, so read the schedule again before retrying.

## Views

Private draft: `id`, `revision`, `status`, `candidatePlaceIds`,
`selectedPlaceIds`, `pinnedPlaceIds`, `plan`, `cost`, `validation`, `createdAt`,
`savedAt`, and optional AI `proposal`. Agent history/tool logs are backend-only
and never returned. Initial status is `candidates`; the other phases are `confirmed`,
`review`, `saved`. Initial plan/cost/validation/savedAt are null. Selection starts
as all proposed candidates; pins start empty.

Saved view: `id`, `revision`, `status: "saved"`, `plan`, `cost`, `savedAt`.
Only this final schedule/spending projection is visible to other members.

## Errors

Errors use `application/problem+json` and the existing
`type`, `title`, `status`, `detail` shape. Validation errors add `errors` entries
with `{ pointer, detail }` (schema issues) or `{ parameter, detail }` (queries).
Plan-invalid errors add `{ rule, detail }` entries from the five-rule validator.
No error echoes input values, tokens, raw database errors or stack traces.

| Type                          | Status | Condition                                                                                                  |
| ----------------------------- | -----: | ---------------------------------------------------------------------------------------------------------- |
| `/problems/validation`        |    400 | Invalid body, path, query or malformed JSON.                                                               |
| `/problems/unauthorized`      |    401 | Missing/invalid/expired bearer token.                                                                      |
| `/problems/not-found`         |    404 | Hidden/nonexistent draft or no access to the selected group.                                               |
| `/problems/conflict`          |    409 | Stale revision, wrong phase, pin/selection mismatch, changed spending. A stale shared edit adds `current`. |
| `/problems/content-too-large` |    413 | JSON body exceeds 256 KiB.                                                                                 |
| `/problems/unsupported-media` |    415 | A mutation body is not `application/json`.                                                                 |
| `/problems/plan-invalid`      |    422 | Final validation found business violations, or a schedule named an invented place.                         |
| `/problems/unavailable`       |    503 | Required auth/store/cost/model is unconfigured or a known dependency failed.                               |
| `/problems/agent-result`      |    502 | The provider returned no usable schedule or changed confirmed constraints.                                 |
| `/problems/internal`          |    500 | Unexpected failure; detail is `The request could not be completed.`                                        |

## Concurrency and idempotency

Updates use an atomic compare-and-swap on `revision`. A stale edit/confirmation
cannot replace newer work; a losing concurrent edit returns 409.

Save is idempotent per draft, without an additional idempotency-key header. The
store commits draft transition and one final `plans` row in a single transaction;
the final plan's ID is the draft ID (unique primary key). Concurrent identical
Save requests return the same saved view. A retry may use the revision saved from
or the resulting saved revision. Other old revisions return 409. Retries still
require valid auth and current group membership. No other mutation is permitted
after Save.

## Wiring and persistence

`createBackend({ planner: { verifyToken, computeCost, store } })` wires the module
to the same reader/clock as the app. All three dependencies are required; there is
no default authenticated user or application memory store. Ninh's checked-data
cost calculation is now wired by default; injected cost/model functions remain
available for isolated tests.
Unconfigured routes fail closed with structured errors.

The integration branch includes `plans/postgres-store.js`, backed by
`DATABASE_URL` and `supabase/migrations/`. A transaction updates the draft only
when its revision matches and inserts the final `plans` row using the same ID.
Failure rolls back both writes; a unique primary key prevents duplicate saved
plans. Groups/caps come from the same PostgreSQL store as the Groups API.
Browser roles have no direct table writes, so sharing goes through Express.
`GEMINI_API_KEY` enables generation; manual review/Save needs no model key.
HTTP tests use a test-only store; actual PostgreSQL verification is recorded
separately in `docs/pa3/AI-LOG.md`.

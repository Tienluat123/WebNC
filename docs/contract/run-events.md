# Planner runs and structured events

`POST /groups/:groupId/plans/runs` opens a measurement when the authenticated
planner form opens, before selecting places or asking the model. Body: exactly
`{ "mode": "ai" | "manual" }`. Success: `201 application/json`, exactly
`{ "runId": "<server-generated UUID>" }`, with `Cache-Control: no-store`.
Both modes use the same clock and event format. Opening a run does not create a
draft, confirm candidates, invoke the model or share a schedule.

The browser sends `X-Run-Id` on candidate creation/proposal. The backend verifies
that the run belongs to the authenticated creator and route group. An invalid
UUID is 400; unavailable, wrong-user and wrong-group runs all return the same 404. Missing/invalid authentication is 401. Unknown body/query fields and invalid
modes are 400; non-JSON writes are 415. Dependency failures are redacted 503.

The backend persists the run ID in the draft. Later operations use that stored
ID, never a model argument or a replacement header. New draft/saved views contain
`runId`; older records may omit it. For older clients that omit the header, an
enabled backend opens the run at their first create/propose request. Such runs
cannot measure earlier form interaction; the UI opens the run before interaction.
Editing a saved schedule together also records to its original run, whichever group
member edits. That endpoint and [stop reports](problem-reports.md) are the only ones
that write to a run their caller did not open.

An existing draft keeps its original run when restored. A new form opens a new
run; changing between AI/manual selection keeps the original run and its time.

## Log boundary

Each run-event stdout line is JSON with exactly `level`, `time` (ISO timestamp), `service`
(`planner`), `runId`, `event` and `metrics`. Event names and metric fields are
closed schemas. Only numeric measurements, booleans and explicitly enumerated
labels are accepted. No prompts, tool arguments/results, user-written content,
provider responses, raw errors, credentials, user/group IDs, names or emails enter
this boundary. Unknown model/tool/error labels are mapped to fixed labels.

| Event              | Measurements                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `request_opened`   | Initial mode, from opening the authenticated form                                                                                           |
| `model_call`       | Model label, duration, success/error category, provider attempts, input/output/thinking tokens; missing usage is null, not an invented zero |
| `tool_call`        | Tool label, source, duration, schema-valid flag and success                                                                                 |
| `repair_round`     | Actual repair round number                                                                                                                  |
| `validator_run`    | Phase, duration, validity, violation count and fixed rule labels; no violation text                                                         |
| `run_limited`      | Actual timeout/tool/repair reason, elapsed active time, tool count and repair count                                                         |
| `schedule_edited`  | Revision and AI/manual source after an update succeeds                                                                                      |
| `problem_reported` | Saved stop place ID and problem category only. Written atomically with the [report](problem-reports.md).                                    |
| `plan_saved`       | Revision and elapsed time from form opening, after Save succeeds                                                                            |

Model/provider failures and rejected tool schemas are measured too. Metrics do
not change the agent's 12-call, 90-second or two-repair ceilings. A failed
validator never produces `plan_saved`. Idempotent Save retries do not count as
another saved plan.

## Storage and access

`planner_runs` stores ownership privately. `run_events` stores the same redacted
event records as stdout, ordered by a database sequence and indexed by run ID
and time. Both tables enable RLS without browser policies; only the backend DB
role can access them. No public trace/dashboard endpoint is introduced here;
admin access is a separate PA5 task. Never expose raw database rows to members.

Production uses PostgreSQL; tests inject a synthetic store and capture stdout.
Writes for one operation are flushed before its HTTP response. A storage failure
returns a redacted 503, not a successful claim of persisted telemetry. Application
and event writes are not one transaction: a mutation may already have committed
when telemetry fails. Existing revision/idempotency protections still apply.
Database schema changes require the supplied migration before deploying this code.

## Local verification (23 December 2026)

The original six event tests failed before implementation. Eight event tests and
one browser-client HTTP test now pass, including repair/timeout events, private
content exclusion, ownership, manual form time and idempotent Save. The complete
project check passed on the combined source after the version merge: 333/333 tests, lint, format, types
and frontend build. The local checkout's ignored IDE hook is excluded from that
copy; HTTP tests require permission to open localhost ports.

A disposable PostgreSQL 14.20 instance applied the migration and stored all five
events of a synthetic manual HTTP review/Save flow. Event rows matched captured
stdout. Both tables had RLS enabled and rejected SELECT as `anon` and
`authenticated`. This used the real run-event SQL adapter and a synthetic plan
store, not the cloud database.

Local Chrome checked manual Save, restoring the original run without opening
another, one run per form under StrictMode, retry after a failed opening, the AI
form and a 390 px viewport. The harness used checked synthetic starting places
and a synthetic description reader; external requests were blocked.

Cloud migration, live verification and dashboard/trace/SLO remain separate work.

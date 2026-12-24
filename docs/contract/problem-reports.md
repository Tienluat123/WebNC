# Problems on a saved schedule

Use `/groups/:groupId/plans/:id/reports` with the same Bearer authentication,
group membership check and no-store responses as the [plan API](plans.md).
Only a saved schedule linked to a run accepts reports. No query parameters.

- POST JSON with zero-based `dayIndex` and `stopIndex`, matching `placeId`,
  `kind` (`closed`, `wrong_price`, `too_far`, `poor_fit`) and optional `note`
  (up to 500 characters, no NUL). No other fields. The server derives the
  reporter from authentication and the run from the plan. Each successful
  POST creates a separate report (201). A repeated submission is a new report.
- The response includes the submitted fields, `note` defaulting to an empty
  string, a UUID `id`, `runId` and ISO timestamp `createdAt`. The reporter ID
  stays private. The group sees notes. No report data goes to the model.
- GET returns 200 with `{ reports, canTrace }` for this schedule, newest first,
  without paging. Each entry has the same shape as the POST result.
- GET the same path with `/trace` appended for a read-only `{ events }` view
  of this run in insertion order. Requires both group membership and the
  server-side admin role. This view is scoped to a schedule and does not
  grant the general dashboard access tracked in #39.
- A successful insert and its `problem_reported` run event commit in one
  PostgreSQL transaction. Metrics contain only `placeId` and `kind`.
  The reporter does not acquire control of the run or its other events.

Errors use application/problem+json. Invalid fields, malformed JSON or
query parameters return 400, missing or invalid credentials 401, nonmembers,
inaccessible plans, unknown stops and denied trace access 404, own drafts
and legacy saved schedules without run IDs 409, oversized bodies 413,
non-JSON POSTs 415, unavailable storage 503. Apply
`20261223020000_problem_reports.sql` after the run and role migrations.

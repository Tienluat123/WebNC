# Model-request SLO and email alerts

The SLO is **at least 90% of completed backend model requests succeed within
60,000 ms**, over the previous rolling hour, with at least five observations.
It measures the existing `model_call` events, including bounded provider retries
and failures; it excludes human confirmation time. Dashboard time-to-Save remains
a separate end-to-end metric. This is not a guarantee that a full itinerary is
saved within 60 seconds.

A check uses a stable 15-minute UTC bucket and `[end - 1 hour, end)`. Samples below
five are insufficient, not healthy. Exactly 90% meets the SLO. Invalid/oversized
data fails closed. A healthy/insufficient check never sends an alert.

## Delivery and storage

Luật selected email. Render Free blocks outbound SMTP ports 25/465/587, so the
watcher runs in GitHub Actions every 15 minutes, independently of Render's sleep.
The schedule is best-effort; history records the actual check and send times.
No Render upgrade or additional email provider account is selected by this code.
Use an existing SMTP account configured privately. See
[Render's Free limitations](https://render.com/docs/free) and
[Nodemailer SMTP options](https://nodemailer.com/smtp).

Backend/GitHub configuration names: `DATABASE_URL`, `SLO_EMAIL_ENABLED`,
`SLO_SMTP_HOST`, `SLO_SMTP_PORT` (default 587), `SLO_SMTP_USER`, `SLO_SMTP_PASS`,
`SLO_EMAIL_FROM`, `SLO_EMAIL_TO`. Values stay in GitHub Secrets or private local
configuration. TLS and certificate verification are required. SMTP protocol/debug
logging and external/file content sources are disabled. No configuration value,
address, recipient list or raw transport error is logged or sent to the model.

Normal alerts have a one-hour cooldown. A transaction/unique bucket claim prevents
duplicate send attempts by concurrent or repeated jobs. Claims persist as pending;
success becomes sent only after the SMTP relay accepts the message. Rejection
becomes failed with a fixed error category. Sent means relay acceptance, not proof
that someone read the inbox. A crash/recording failure can leave a pending claim;
it must not be silently resent as if nothing happened.

`slo_checks` stores the latest bucket result; `slo_alerts` stores immutable check
snapshots with delivery state. Both tables are backend-only with RLS and no browser
privileges. The `alert_fired` stdout record contains the alert ID, exact recorded
send timestamp and safe numeric SLO measurements; it has service `slo` and null
runId because the alert covers a window, not a fabricated planner run.

## Read-only history

`GET /admin/observability/alerts` returns `{ definition, lastCheck, alerts }` with
at most 20 recent alerts. It uses the same stored-admin gate as #39; other callers
receive 404. Unknown/repeated parameters are 400 after authorization. No write
endpoint exists. SMTP settings, email addresses and raw errors are never returned.

## Intentional verification

An explicit workflow-dispatch input or `--intentional-test` runs a synthetic missed
check and sends a message labelled **INTENTIONAL TEST**, if privately configured.
Its history/log record is marked `intentional: true`; it does not insert invented
planner events or claim an actual outage. It is not the real-agent study or the
post-mortem incident. Normal scheduled checks always use real `run_events`.

One real accepted notification and its matching log/history timestamp are still
required for completion. Unit tests and the local fake sender do not count.

## Enable and verify privately

1. After deployment approval, apply
   `supabase/migrations/20261224000000_slo_alerts.sql` using the trusted database
   connection. The earlier run-event and account-role migrations are prerequisites.
2. In GitHub **Settings → Secrets and variables → Actions**, add repository secrets
   `DATABASE_URL` and the `SLO_SMTP_*` / `SLO_EMAIL_*` settings listed above
   (`SLO_SMTP_PORT` is optional). Set the repository **variable**
   `SLO_EMAIL_ENABLED` to `true` only when the private sender and recipient are ready.
   Keep these out of Vite variables, screenshots, chat, commits and public evidence.
3. The workflow installs with `npm ci --ignore-scripts` and runs
   `npm run slo:check` using `.nvmrc`; no Gemini key is supplied.
   No dependency lifecycle scripts or frontend build are needed by the watcher.
   An unset/false enable flag skips the scheduled job. Missing required configuration
   fails explicitly; it is never reported as a healthy service.
4. After approval to send, dispatch **SLO email watcher** with `intentional_test=true`
   once. Check the inbox privately, match its alert ID/time to `alert_fired` and the
   admin history, and record only redacted evidence in PA5.md. A pending/failed
   record or a unit test is not a successful real notification.

Local command: `npm run slo:check`; explicit verification:
`npm run slo:check -- --intentional-test`. Both require private configuration;
never run either against production merely to test the implementation. Scheduled
Actions can be delayed or disabled; a last-check age above 35 minutes is shown in
the UI and needs investigation. A failed same-bucket claim is retained and not
automatically retried, preventing duplicate delivery after uncertain outcomes.

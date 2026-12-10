# Render Free deployment

The team selected Render Free on 2026-12-08. The prepared Blueprint is
[`render.yaml`](../../render.yaml): one Node web service serves the Vite build and
Express API. Supabase remains the existing database/auth provider. This document
now includes the public URL <https://ai-travel-planner-pa3.onrender.com>.
Render reported deployment success for `d82445c` on 2026-12-10. Public HTTP smoke
checks passed. Four dedicated demo accounts now pass deployed browser login,
shared group/cap reads and cross-member cap rejection; authenticated draft/Save
and real-model walkthrough checks remain pending.

## Create the service

1. Sign in at <https://dashboard.render.com/> with the GitHub account that can read
   `Tienluat123/WebNC`.
2. After the checked integration commit is pushed, create a Blueprint from the
   repository, branch `luat/pa3-integration`, using root `render.yaml`.
3. Confirm the service is **Free** in Singapore. The Blueprint creates no database
   or paid resource. Automatic deployments are off; deploy a reviewed commit.
4. Enter the prompted backend variables in Render: `DATABASE_URL`, `SUPABASE_URL`,
   `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`. Use the existing Supabase project's
   connection details. Prefer its session-pooler URL for a host needing IPv4.
   `CURSOR_SECRET` is generated once by Render. Do not paste secret values in Git.
5. Build is `npm ci --include=dev && npm run check`; start is `npm start`.
   Node is pinned to 22.23.2. `/health` reports the running process; actual
   authenticated DB/model actions must also be verified below.
6. Copy the assigned HTTPS URL into `PA3.md`. In Supabase Auth URL Configuration,
   add that origin to the allowed Site/Redirect URLs as appropriate for the
   project's email confirmation/login setup. Preserve the local dev URL.

Vite uses the public Supabase URL/anon configuration available at build time.
Rebuild after changing those public configuration values. Gemini and the DB URL
remain backend-only. `SERVE_FRONTEND=true` serves only `dist/`, never the workspace.

## Verify on the public URL

Four demo accounts are prepared and verified. The owner requested that login
details and the shared-group entry link stay in a local, Git-ignored handoff;
[PA3.md](../../PA3.md#grading-access) records availability without credentials.
Use these accounts to complete the remaining workflow checks, with different caps.
For dedicated grading demos, an authorized project administrator can create four
users with email/password and individually enable Auto Confirm User; this does
not require four real inboxes or disabling confirmation globally. Ordinary
self-service signups require the project's normal email-confirmation flow.
Create the group using the first account, then join from
the other three using its invite link. Set a different self-cap in each account;
verify every login before the handoff. The rubric asks for four working grading
accounts in PA3.md; the owner explicitly chose to keep their credentials local.
Private delivery to the lecturer remains to be arranged. Use dedicated demo
accounts with synthetic data and appropriate caps. Database/model keys remain
backend secrets.

- Search with combined filters, inspect menu/hours, and verify the source credits.
- Generate 8–12 scored candidates, inspect member reasoning/frame, remove/pin,
  confirm, inspect/edit schedule and cost, review again, then explicitly Save.
- From a second member's account, call the draft URL before Save: expect 404.
  The saved plan should become readable by current group members.
- Try changing another member's cap: expect the contracted rejection.
- Send invalid plans directly to the schedule/Save API and record the named rule.
  Repeat Save and verify one final row/ID, including after reload.
- Inspect a limited draft and red warning. Confirm that a preview is unreviewed
  and cannot bypass the backend Save gate.

Record actual results and the short deployment video; do not mark these steps
passed from local fixtures alone.

## Availability

Render Free sleeps after 15 idle minutes and can take about a minute to wake.
Keep the deployment available through PA4 grading and include the required
recording of at most five minutes. See the official
[Free instance limits](https://render.com/docs/free) and
[Blueprint reference](https://render.com/docs/blueprint-spec).

# PA5 — AI Travel Planner

Deadline: **24 December 2026, 22:00 Asia/Ho_Chi_Minh**. The public site runs the commit tagged
[`pa5`](https://github.com/Tienluat123/WebNC/tree/pa5), `5abedba35dbc0ab1c6ee5630578de63354fbe2a3`,
and stays on it through 31 December 2026, 22:00. Commits on `main` after the tag change only documents and the study
report script, not the website.

## Deployment

- Website: [AI Travel Planner](https://ai-travel-planner-pa3.onrender.com/).
- Runtime commit: [`GET /version`](https://ai-travel-planner-pa3.onrender.com/version).
- Health check: [`GET /health`](https://ai-travel-planner-pa3.onrender.com/health).
- Service configuration: [render.yaml](render.yaml), Render Free, Singapore,
  Node.js 22.23.2, branch `main`, automatic deploys off in the blueprint.
- Build: `npm ci --include=dev && npm run check`. Start: `npm start`.

The backend reads Render's automatically supplied `RENDER_GIT_COMMIT`; it returns
`{"commit":"unknown"}` when that variable is absent or empty. The footer shows the
first seven characters and links to the complete value. It never guesses a commit
from the checkout or frontend build. See the [endpoint contract](docs/contract/version.md)
and [Render's environment-variable documentation](https://render.com/docs/environment-variables).

### Deploy a checked commit

1. Merge the feature PR into `main` after the required checks pass. Record the full
   merge commit SHA; for the final release it must match the `pa5` tag.
2. Open the existing `ai-travel-planner-pa3` service in Render. Check the linked
   repository, branch and commands against `render.yaml`; keep automatic deploys off
   for the grading freeze.
3. Select **Manual Deploy → Deploy a specific commit** and select the checked SHA.
   For a current `main` release, **Deploy latest commit** is also available; verify
   its SHA rather than assuming which commit is latest.
4. Wait for **Live**, then check `/health`, `/version` and the footer. Compare the
   full returned commit with the intended SHA and exercise sign-in and the Save flow.
5. Record the deployment time, commit and actual results below. Keep the exact final
   tagged deployment through the grading freeze.

Source: [Render deployment instructions](https://render.com/docs/deploys).

### Configuration locations

| Location                                                       | Purpose                                                                           |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Render service → Environment                                   | Runtime database, Supabase, cursor and Gemini configuration. Keep values private. |
| GitHub repository → Settings → Secrets and variables → Actions | CI-only secrets used by the eval workflow. These do not configure Render.         |
| Ignored local `.env`                                           | Local development only. Never copy its contents into evidence or Git.             |
| `.env.example` and `render.yaml`                               | Variable names and public configuration, without private values.                  |

Do not set a replacement `RENDER_GIT_COMMIT` manually. The runtime endpoint exposes
only the commit, not the service's environment or credentials.

### Rollback

1. Before the final grading freeze, record the current commit from `/version` and
   choose a recent successful deployment with compatible database/configuration.
2. In the service's **Deploys** page, use an enabled **Rollback** button for that
   deployment and confirm **Rollback to this deploy**.
3. After **Live**, check `/health`, sign-in and a saved schedule. If the target has
   `/version`, verify that it reports the target SHA. A target predating `/version`
   needs its SHA checked in Render's deployment details instead.
4. Deploy the intended release again and verify its complete `/version` SHA. Record
   both directions and the observed results; a written procedure is not a rollback test.

Render reuses the selected build artifact and only some earlier configuration.
Rollback does not restore database contents or undo migrations; check compatibility
before selecting the target. It also disables automatic deploys. See
[Render's rollback documentation](https://render.com/docs/rollbacks).

### Verification evidence

| Check                                 | Actual status on 24 December 2026                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Endpoint contract tests               | Three tests failed with 404 before implementation; all three passed afterwards. Synthetic environment and fake model only.                                                                                         |
| Project checks                        | Clean source copy: lint, format, types, 324/324 tests and frontend build passed. The original checkout includes an ignored IDE hook that fails ESLint; HTTP tests also require permission to open localhost ports. |
| Browser footer                        | Local Chrome: seven-character commit, full SHA in link title, full `unknown`, explicit HTTP 503 failure state, footer within a 390 px viewport. External requests blocked.                                         |
| Live deployment containing `/version` | `/version` returned `efe85a3775d1401a72e1e159f749dca3c3a1cc97` with HTTP 200 and the footer showed `efe85a3`.                                                                                                      |
| Actual rollback and restoration       | Done in both directions on 24 December; see the table below.                                                                                                                                                       |
| Final `pa5` tag and freeze            | Tag pushed at 20:32 (UTC+7) on `5abedba`. `/version` returned the same full commit before and after. No deployment until 31 December, 22:00.                                                                       |

### Rollback exercise — 24 December 2026

Times are Vietnam time (UTC+7). Luật operated Render. "Started" is the deployment
time recorded by GitHub; "checked" is when the public site was read.

| Step                  | Started  | Checked  | Complete `/version` commit                 | `/health` |
| --------------------- | -------- | -------- | ------------------------------------------ | --------- |
| Deploy the new commit | 12:09:14 | 12:11:46 | `efe85a3775d1401a72e1e159f749dca3c3a1cc97` | 200       |
| Roll back             | 12:15:08 | 12:16:51 | `327522e2abd25598967342f4b99ff7e26e3007f8` | 200       |
| Deploy it again       | 12:18:06 | 12:23:12 | `efe85a3775d1401a72e1e159f749dca3c3a1cc97` | 200       |

- GitHub recorded the last deployment as successful at 12:22:50. Until then the site
  kept serving `327522e`, so the build caused no gap in the checks we made.
- On the rolled-back version Luật signed in and opened a saved schedule. The place list
  and sign-in form also loaded without a JavaScript error.
- The rollback did not touch the database. The older commit ran with the newer tables
  in place; it returned 404 for posts and companions, which it does not contain.
- On `efe85a3`, requests without sign-in returned 401 for groups, profile, posts and
  companions, and 404 for the admin access check.

### Outage seen on 24 December 2026

The public site answered 502 at 12:49 and again at 12:58 (UTC+7). At 13:17 `/version`
returned `efe85a3` and `/health` returned 200. GitHub recorded no deployment after 12:18.
The exact start, end and cause are unknown; Render's logs have not been read.

Other submission evidence is tracked in the [PA5 plan](docs/pa5/README.md).

## Cut by the product owners

None as of 24 December 2026. No product-owner post or decision was available to
authorize cuts, so all brief items remain in scope. The scope review is recorded
in [issue #36](https://github.com/Tienluat123/WebNC/issues/36#issuecomment-7999036688);
#44, #46 and #47 are merged and part of the tagged deployment.

## Observability — delivered (#39), release follow-ups in #51

Admin page: [Dashboard and trace](https://ai-travel-planner-pa3.onrender.com/?view=observability).
Deployment screenshots at `327522e` on 24 December verify this entry, admin
navigation, all eight metric cards and separate events for the saved manual run.
The navigation appears only after the backend confirms admin access.
Non-admin API requests return 404, and all observability operations are read-only.

The page shows all eight metric groups: plans/hour, p50/p90 time to Save, tool
schema share, repair rounds, blocked validator violations, unique timeout/tool
limit runs, model failures/timeouts and estimated model cost versus a monitoring
reference. Each trace event is a separate row, with pagination and run selection.
See [definitions, privacy and verification](docs/contract/observability.md).

Apply the run-event and account-role migrations before deployment, then provision
and verify the admin grading account. Supabase user metadata does not grant a
role. Credentials belong only in the ignored private `ACCESS.md` and submission ZIP.
Four new dedicated grading accounts passed real password login and deployed
profile requests at 2026-12-24T01:26:01.109Z. The admin gate returned 200
for admin and 404 for the two members/business; both members read the same
two-member group. Credentials remain only in private ACCESS.md.

The optional backend `OBS_INPUT_USD_PER_MILLION`, `OBS_OUTPUT_USD_PER_MILLION`
and `OBS_COST_CAP_USD` settings are unconfigured by default. Calls with missing
usage/prices, including incomplete retry usage, are left out and counted beside the total. The reference does not
enforce spending; no verified provider bill or current Free-tier state is claimed.

The 24-hour view at 09:59 ICT showed 1 saved plan (0.04/hour), p50/p90 872.77
seconds from one manual sample, and 125 violations across 9 blocked/11 total
validator invocations. There were no model/tool calls in this window. The
duration includes user interaction; it does not measure Gemini performance.
Zero model cost here is a no-call result, not evidence of configured prices.

A numeric trace-order defect was reproduced against the 23 stored events without
writing data. [PR #71](https://github.com/Tienluat123/WebNC/pull/71) fixes numeric
sequence and cursor completeness and adds a test. It is deployed
with `efe85a3`; the order of a live trace has not been checked again since then.

Standard paid-tier-equivalent monitoring prices were verified on 24 December:
USD 0.30 per million input tokens and USD 2.50 per million output/thinking tokens.
Source: [Google's model pricing table](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite).
The prices and `OBS_COST_CAP_USD=1` are set on Render. The earlier choice of USD 0.10 was
raised because the study runs alone cost about USD 0.25.
See [prepared configuration](docs/contract/observability.md#prepared-runtime-prices--24-december-2026).
No billing setting, real model request or deployment was made for this check.
Real agent runs were logged later that day: see
[the cost of one plan](#model-and-cost-of-one-plan). The owner accepted #39's delivered
dashboard/trace based on the deployed manual evidence and deferred new Gemini
verification to #51.

**Live dashboard on the tagged commit:** at 19:35 on 24 December (Vietnam time) the one-hour view
showed all eight metrics with real runs: 21 saved plans, p50 19.16 s and p90 44.41 s to Save, 127 of
127 tool calls with the correct structure, 10 repair rounds, 29 blocked violations, 1 run stopped by
the tool limit, 0 model errors in 54 calls, and **USD 0.274 of the USD 1 reference (27.45%)**. Two
retried calls have incomplete usage and are left out of that cost. Most of these runs came from the
[scripted comparison](docs/manual-vs-agent.md). The cost first appeared after
[PR #85](https://github.com/Tienluat123/WebNC/pull/85) fixed the estimate.

Local validation: 348/348 tests and all project checks, disposable PostgreSQL and
Chrome at desktop/390 px. The test database used a fake model, synthetic rates,
a fixed clock and synthetic plan storage; those results are functional evidence,
not the real-agent/manual study or live SLO evidence.

## SLO and alert

**SLO:** at least 90% of completed backend model requests succeed within 60,000 ms,
measured over one hour with at least five samples. The measurement uses
`model_call`, including provider retries/failures, and excludes user interaction.
It is separate from the dashboard's time-to-Save metric.

The opt-in [GitHub Actions watcher](.github/workflows/slo.yml) checks every
15 minutes at minutes 07/22/37/52 UTC. Each check measures `[bucket end - 1 hour,
bucket end)` at the preceding quarter-hour; history records the actual check time.
Below five samples is insufficient, not healthy. A missed SLO sends one private
SMTP email with a one-hour normal-alert cooldown and a persistent unique-bucket
claim. `alert_fired` records the alert ID and exact relay-acceptance timestamp.
Render Free's blocked SMTP ports are avoided by running the watcher in Actions.

History is the **SLO and alert** section of the admin dashboard, backed by
`GET /admin/observability/alerts`. It shows the latest measured check, stale results,
and 20 pending/sent/failed records. Intentional tests are labelled separately and
never create planner events or replace measured check history. No email address
or SMTP credential is exposed by this API.

**Verification:** 358/358 local tests and all project checks passed. PR #67 checks,
real-model eval and Sonar passed before its approved merge as
`327522e2abd25598967342f4b99ff7e26e3007f8`. The SLO migration is applied with
RLS/browser access denial; the watcher is enabled with private GitHub Secrets.

**Real intentional notification:** [Actions run 51484999161](https://github.com/Tienluat123/WebNC/actions/runs/51484999161)
completed successfully. Gmail's SMTP relay accepted one email labelled
`[PA5 INTENTIONAL TEST] Model-request SLO`. Alert ID:
`8cca9a87-b8e6-4fa0-858b-e89b830426a3`. Its recorded send time
`2026-12-24T01:44:00.339Z` matches `alert_fired` exactly
(08:44:00 on 24 December, Vietnam time). No planner events were fabricated and
this test is not claimed as a real outage or the agent/manual study.

The deployment returned health/version 200 at the exact merge commit. The admin
history API returned 200, passed its strict schema and showed the same intentional
sent record. **User confirmed the labelled email arrived in Inbox with the same alert ID.** No email address,
password or transport secret is included in this evidence.

**Scheduled check:** [run 51540467793](https://github.com/Tienluat123/WebNC/actions/runs/51540467793)
started by schedule at 14:56 on 24 December (Vietnam time) and completed. It found fewer than
five samples, so its result was insufficient. By 19:00 GitHub had started only this one
scheduled run, far fewer than one every 15 minutes, so the interval is not reliable.

**Measured result:** [run 51584554052](https://github.com/Tienluat123/WebNC/actions/runs/51584554052),
started by hand at 19:25, measured 18:15 to 19:15 (Vietnam time). All 59 model requests succeeded within
60 seconds, so the SLO was met and no email was needed. Most of these requests came from the
[scripted comparison](docs/manual-vs-agent.md).

See the [SLO contract and setup](docs/contract/slo.md).

## Live run logging acceptance (#38)

The deployment was verified at commit `67ca08a84247bb5908af9bf2e32093634b4b638d`
with health/version HTTP 200. At 2026-12-23T18:03:20.127Z, a single database read
verified run `698090f4-f625-489d-a6ea-3ed30a0f706c`: 23 ordered events from
`request_opened` to `plan_saved`, including `validator_run` and `schedule_edited`.
All event metrics passed the closed privacy schema. This is a real manual Save,
not the ten-request AI/manual study or the final tagged-release evidence.

## Companion discovery (#47)

The group page includes **Tìm bạn đồng hành**, collapsed until opened. A signed-in
user explicitly chooses fixed interests and opts in before appearing or discovering
others. Cards show random public pseudonyms and shared interest categories. AI
scores run only after pressing the scoring button, use only the validated
`get_profile` interest/alias projection, and are never replaced with invented
fallback values. Private account/group free-text interests, names, emails and IDs
are excluded from model input.

Block hides both directions; reporting records a fixed reason and hides the target
from its reporter. Visibility is checked again after model generation. See the
[contract and privacy boundary](docs/contract/companions.md). All local checks passed with 366/366 tests; PostgreSQL and Chrome checks used
synthetic identities/models only. The migration
is on the deployment database and the feature is deployed with `efe85a3`.

**Use on the deployment:** on 24 December at 21:05 (UTC+7) an automated browser test, not a person, used
the public site at `5abedba` with three temporary accounts. All three opted in and saw each other. One
real AI request returned a score for both other people (100/100; all three had chosen the same
interests). After A blocked B, neither saw the other. After A reported C, C was hidden from A, while C
could still see A, as designed. The three accounts and their data were then deleted.

## Shared editing, stop reports and posts (#44, #45, #46)

- **Edit together (#44):** any member of the group may edit a saved schedule. A stale
  revision gets 409 with the latest version; the editor reads the other person's change
  before continuing, so nothing is overwritten unseen. Every edit passes the backend validator and
  is recorded in the run trace. See the [contract](docs/contract/plans.md#editing-a-shared-schedule).
- **Report a stop (#45):** a member reports a closed, wrongly priced, too distant or
  unsuitable stop. The group sees the list, and an admin can open the trace of that run.
  See the [contract](docs/contract/problem-reports.md).
- **Posts (#46):** members post moments; a business submits promotions that stay hidden
  until an admin approves them; everyone signed in can like and comment. Promotions never
  reach the agent's tools. See the [contract](docs/contract/posts.md).

**Verification:** on 24 December, main `efe85a3` ran locally with a disposable PostgreSQL
and synthetic accounts. API checks passed for all three. In the browser, a stale edit was
merged and a stop report sent; the posts page was viewed at 375 px.
The database migrations are applied on Supabase. All three are deployed since `efe85a3`.

**Use on the deployment:** Nghi Văn tested all three signed in on the public site on
24 December, 19:34 to about 19:55 (UTC+7). `/version` returned `f997f6a` shortly before the
first check and `5abedba` at 19:56; the later commit changes only the dashboard cost.

| Check                                                                                      | Result                                                                                     |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Report a wrong price on stop 1, reload and open the schedule again (#45)                   | Listed with its run code; `problem_reported` is in the log of run `0f77f834` at 19:34:20   |
| Post a moment, like, unlike, like again and comment, then reload (#46)                     | Posted 19:37, comment 19:38; the post, one like and one comment remained                   |
| Edit one saved schedule in two open tabs and save both (#44)                               | The second Save was stopped and showed the first change; after review both edits were kept |
| A business submits a promotion; a member looks before and after an admin approves it (#46) | Submitted 19:54; hidden from the member until approved, then in the feed                   |

Reloading the page returns to the places list, so the open schedule must be opened again
from the group page. Nothing was lost.

## Post-mortem (#49)

[The agent command wrote an over-cap plan, 17 December 2026](docs/postmortem/2026-12-17-limited-draft-over-cap.md).
CI blocked the pull request; no user saw the schedule. The document covers all seven
sections, with evidence for each timeline entry and the status of each follow-up.

## Agent against manual mode (#48)

[Ten requests in both modes on the deployed site](docs/manual-vs-agent.md), timed from the run
log. **An automated script operated both modes, not a person.** The median of agent time ÷
scripted manual time is 2.61, so the target of at most half is not met against that baseline.
One person, Đặng Nghi Văn, then did seven of the requests in both modes. The median ratio is
0.39, so the target is met on those seven; s02 and s05 missed it. s06, s08 and s10 were not done
by a person. The page includes the raw log lines, the failed runs and where the agent lost.

## Model and cost of one plan

The deployed backend uses Google Gemini `gemini-3.5-flash-lite`. Ten agent plans saved on the
deployment on 24 December cost **USD 0.014 to 0.025 each, median 0.016**. One plan took 3 or 4
model calls and about 31,000 to 45,000 input tokens. The tokens come from the `model_call` lines
in [events.jsonl](docs/study/events.jsonl), the prices from the standard paid tier above
(USD 0.30 and 2.50 per million). It is an estimate from measured tokens, not a bill. Gemini
returned no thinking-token count, which is priced as zero, and one call's failed retries are not
in the log.

## Video (#50)

[Walkthrough recording](https://drive.google.com/file/d/1lq4A4oB16vnKBsUr2fR8lo7Oan9vYKUy/view?usp=sharing),
8 min 42 s, open to anyone with the link. It shows the public site on 24 December, 19:07 to 19:18 (UTC+7).

**Limits:** it was recorded before the `pa5` tag, on commit `cd929ab`, and it is edited, not one continuous
take. After that commit the website code changed only in how the admin dashboard estimates model cost.

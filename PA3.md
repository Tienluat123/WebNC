# PA3 — AI Travel Planner

**Status: deployment/submission handoff in progress; this is not a claim that all
rubric items are complete.** Deadline: Tuesday, 15 December 2026, 22:00
Asia/Ho_Chi_Minh, as stated in the updated class brief (section 7).

## Access and recording

- Public application/API URL: <https://ai-travel-planner-pa3.onrender.com>.
  Render reported a successful deployment of `ea7b121` on 2026-12-15. Direct
  requests with the four accounts passed for groups, caps, both confirmations,
  draft privacy, refused schedules and repeated Save (manual schedule). The AI
  proposal returned 503 in that check; its walkthrough remains pending.
- Four test accounts in one group: listed under [Grading access](#grading-access).
- Recording, at most five minutes, from request through Save on deployment:
  pending an authenticated deployment walkthrough.
- Repository: <https://github.com/Tienluat123/WebNC>.
- Prepared branch: `luat/pa3-integration`; submission tag `pa3`: not created yet.
- Deployment preparation: [Render Free instructions](docs/pa3/DEPLOYMENT.md).

## Grading access

Four test accounts, all members of one group. They hold no real data: the
addresses are synthetic `example.com` users and the group budget is small,
because anyone who reads this public repository can use them.

Group: <https://ai-travel-planner-pa3.onrender.com/?group=03ed64fb-3eaa-48fe-aac3-d055645a1a08>
(open it, sign in, choose **Nhóm**, then **Lập lịch**). Group total:
1,000,000 VND.

| Member | Email                     | Password                     | Own cap (VND) |
| ------ | ------------------------- | ---------------------------- | ------------: |
| 1      | `pa3-member1@example.com` | `Pa3-demo-vlqD20YO0IhstoNI!` |       200,000 |
| 2      | `pa3-member2@example.com` | `Pa3-demo-K0fywiNaP4n7ZnOs!` |       250,000 |
| 3      | `pa3-member3@example.com` | `Pa3-demo-8fzWWYht7X0GJuIm!` |       300,000 |
| 4      | `pa3-member4@example.com` | `Pa3-demo-888cS3hRZtCOiSqV!` |       350,000 |

Each member sets only their own cap; changing another member's cap returns 403.
All four browser logins/logouts and shared-group/cap reads were verified on the
deployment on 2026-12-10; draft privacy and repeated Save were verified there on
2026-12-15. Agent generation has not passed its deployment walkthrough yet.

## Runtime and data

Node.js 22.23.2, npm 10.9.8, React/TypeScript/Vite, Express, Supabase PostgreSQL
and Supabase Auth. Run `npm ci`, then `npm run check`. Unit/contract tests use
fake models and local HTTP fixtures; they make no real model calls.

Dataset: 150 product-owner places, adapter version `class-data-2026-11-24`.
The raw published JSON is byte-exact; provenance and hashes are in
[the dataset README](backend/data/class/README.md). Images/source metadata is
retained in the raw data; UI credits include OpenStreetMap, Wikimedia and Open-Meteo.
The app fetches a checked, cached seven-day Open-Meteo forecast. CLI runs use the
frozen dev-set weather file and never fetch live weather during evaluation. The snapshot's
`forecastIssuedAt` records retrieval; it is not a claimed provider model-run time.
No holiday feed was supplied; the current snapshot contains no holiday records.

## Agent command and artifacts

```sh
npm run agent -- --data backend/data/class --requests travel-eval/dev-set/requests.jsonl --out eval-output/dev-set-2026-12-15
node travel-eval/eval.mjs --data backend/data/class --requests travel-eval/dev-set/requests.jsonl --plans eval-output/dev-set-2026-12-15/plans.jsonl --tools eval-output/dev-set-2026-12-15/tool-log.jsonl
```

The command reads the class `travel-eval` request format and writes `plans.jsonl`,
`tool-log.jsonl` and `run-report.json` (input hashes, status, stop reason and
measured tokens per request). `travel-eval/` is the published bundle, byte-exact;
`backend/data/class/weather.json` is the dev-set weather file. The command pauses
20 seconds between requests (`--pause`) to stay under the per-minute quota.

Committed run: [`eval-output/dev-set-2026-12-15/`](eval-output/dev-set-2026-12-15/),
all 12 dev-set requests on 2026-12-15 from commit `83613d4`, the first full run
after the two-step scheduling change. It is one run, not the best of several.
The original `eval.mjs` report is
[`eval-report.txt`](eval-output/dev-set-2026-12-15/eval-report.txt) (JSON:
`eval-summary.json`). It says **PASS**:

| Bar                                 | Result          | Target  |
| ----------------------------------- | --------------- | ------- |
| plans over a cap or the group total | 0               | 0       |
| plans with any violation            | 0               | 0       |
| tool calls with correct structure   | 89.6% (103/115) | >= 80%  |
| time for one plan, p90              | 11.9 s          | < 60 s  |
| slowest plan                        | 15.8 s          | <= 90 s |
| most tool calls in a plan           | 11              | <= 12   |

Eleven requests reached a backend-valid plan; d04 (two days, four members) stopped
limited (`tool-limit`, after two repair rounds) with a plan that the evaluator
found no violation in. The model's results differ from run to run: the earlier
committed run, from `b76a6a5`, is kept as history in
[`eval-output/dev-set-2026-12-14/`](eval-output/dev-set-2026-12-14/) and says
**FAIL** (7 plans with violations, all `EMPTY_DAY`, before the two-step
scheduling change).

Things the report counts that we accept rather than hide:

- The 12 wrong-structure calls are the backend's own `get_profile {}` at the start
  of each request. Tools read the member from the session, never from arguments,
  so the call has no `member`. Every model call had the correct structure.
- The tool log renames arguments to the eval names (`placeId` → `place`,
  `fromPlaceId`/`toPlaceId` → `from`/`to`, `plan` → `stops`) and marks each call
  `by: backend` or `by: model`; a refused or malformed call is logged as sent.
- No person is at the keyboard: the command keeps every proposed candidate in
  place of the web app's candidate confirmation.
- A limited request still writes the plan line the agent had, with its status in
  `run-report.json`; no limited draft is ever shared in the app.

Other runs on 2026-12-14 are not committed, and their numbers are in
[AI-LOG.md](AI-LOG.md). The first had five HTTP 429 provider errors (fixed with
the pause). The second showed that the eval command did not hold the model to the
request's starting point (d07 started at p014 instead of p016). The third
rejected such plans but spent the last call on the rejection. The `b76a6a5` run
is the first after both fixes.

Measured cost of one generated plan, d09 in the committed `run-report.json`:
31,955 input and 1,579 output tokens, zero thinking tokens, three provider
requests: `(31955 * 0.30 + 1579 * 2.50) / 1000000 = USD 0.013534`. All twelve
requests together: 505,241 input and 26,411 output tokens, USD 0.2176.

The team's own five-request run with the older `eval:pa3` adapter (backend
`session`/`group` in each input line) is retained as history in
`eval-output/pa3-own-2026-12-08*`; it is not an `eval.mjs` result.

Model: Google Gemini `gemini-3.5-flash-lite`, backend-only. The brief-approved
fallback calls the first three JSON tools in code, lets the model score/frame
places, and greedily places its chosen visits using checked hours/travel. Backend
orchestrated tool calls are labelled `source: backend`. Across proposal and
scheduling, the run retains the twelve-tool ceiling and ninety seconds of active
runtime; user review time is excluded. Plan repair remains limited to two rounds.
Names/emails/credentials are not model inputs; group members use opaque aliases.

`usage-report.json` records measured input, output and thinking tokens. Paid-tier
comparison: `input * 0.30 / 1e6 + (output + thinking) * 2.50 / 1e6` USD, at the
[official Standard rates](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)
checked on 2026-12-08. This estimate is not a verified invoice or billing-tier claim.

## Confirmation, validation and persistence

The model proposes 8–12 candidates with member scores/reasons and a day frame.
The user removes/pins and confirms before scheduling. The user then reviews cost,
may edit, reviews again, and explicitly presses Save. Express checks membership,
creator-only draft access, revisions, pins and the same five-rule validator.
Money is plain backend code, including explicit/reduced/free ticket handling.
A PostgreSQL compare-and-swap transaction creates one final row even on repeated
Save. No private preview is shared before Save.

Contracts: [plans](docs/contract/plans.md), [groups](docs/contract/groups.md),
[public places](docs/contract/endpoint.md). Actual verification history is in
[AI-LOG.md](AI-LOG.md).

## Final submission still required

Verify the public deployment using four accounts and direct invalid API requests;
attach the original scorer report when supplied; add the recording/access details;
assign evidence-backed self-assessment points; run CI; create/push tag `pa3` and
package the committed repository including `.git`. The ZIP name and score must
match `SELF_ASSESSMENT_REPORT.md`. This draft must be completed before submission.
Build the submission archive from a fresh full clone of published refs, excluding
local ignored credentials and IDE checkpoint/stash data from this working copy.

# PA3 — AI Travel Planner

**Status: deployment/submission handoff in progress; this is not a claim that all
rubric items are complete.** Deadline: Tuesday, 15 December 2026, 22:00
Asia/Ho_Chi_Minh, as stated in the updated class brief (section 7).

## Access and recording

- Public application/API URL: <https://ai-travel-planner-pa3.onrender.com>.
  Render reported a successful deployment of `d82445c` on 2026-12-10.
  Public HTTP checks and four-account browser/group/self-cap checks passed;
  authenticated draft/Save and real-model walkthrough remain pending.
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
deployment on 2026-12-10. This does not claim that agent generation, draft
privacy or repeat Save have passed their deployment walkthrough yet.

## Runtime and data

Node.js 22.23.2, npm 10.9.8, React/TypeScript/Vite, Express, Supabase PostgreSQL
and Supabase Auth. Run `npm ci`, then `npm run check`. Unit/contract tests use
fake models and local HTTP fixtures; they make no real model calls.

Dataset: 150 product-owner places, adapter version `class-data-2026-11-24`.
The raw published JSON is byte-exact; provenance and hashes are in
[the dataset README](backend/data/class/README.md). Images/source metadata is
retained in the raw data; UI credits include OpenStreetMap, Wikimedia and Open-Meteo.
The app fetches a checked, cached seven-day Open-Meteo forecast. CLI runs use the
frozen weather file and never fetch live weather during evaluation. The snapshot's
`forecastIssuedAt` records retrieval; it is not a claimed provider model-run time.
No holiday feed was supplied; the current snapshot contains no holiday records.

## Agent command and artifacts

```sh
npm run eval:pa3 -- --data-dir backend/data/class --requests eval-inputs/pa3-own-2026-12-08.jsonl --weather-file eval-inputs/weather-2026-12-08.json --output-dir eval-output/pa3-own-2026-12-08-final
```

The input uses the team's documented JSONL adapter: backend `session` and `group`,
plus a public `request`. The classroom dev set/`travel-eval` format and original
`eval.mjs` were not available to the team at this checkpoint. Adapter alignment
and the original evaluator report remain pending; no homemade report is labelled
as the lecturer's scorer.

Five unchanged team requests cover different member caps, a split-hours museum,
outdoor/rain, a Monday-closure date and a four-member lowest-cap case. Genuine
runs are retained under `eval-output/pa3-own-2026-12-08*`: `plans.jsonl`,
`tool-log.jsonl`, `usage-report.json`. Earlier provider errors and limited outputs
remain visible. Backend validity results are not an original evaluator score.

Latest run (`pa3-own-2026-12-08-final`, started 2026-12-08 01:55:57 UTC):

| Request                | Backend outcome | Tools | Result                         |
| ---------------------- | --------------- | ----: | ------------------------------ |
| museum-split-hours     | ready-to-save   |    10 | Valid; 360,000 VND             |
| cafes-different-caps   | ready-to-save   |    12 | Valid; 134,000 VND             |
| outdoor-rain-window    | provider error  |     — | HTTP 429 after bounded retries |
| monday-closures        | provider error  |     — | HTTP 429 after bounded retries |
| four-member-lowest-cap | provider error  |     — | HTTP 429 after bounded retries |

This run attempted 28 physical provider requests including retries. Successful
responses reported 96,053 input and 6,511 output tokens (zero thinking tokens),
equivalent to USD 0.0450934 at the comparison rates below. Errors can lack usage
metadata; these are observed tokens, not a complete billing statement. The first
retained run produced a valid outdoor plan; it does not replace this run's errors.
Quota remains a deployment readiness issue; no further model retries are needed
until the owner checks the project's limits.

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

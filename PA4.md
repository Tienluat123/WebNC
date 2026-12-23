# PA4 — AI Travel Planner

Due Thursday, 17 December 2026, 22:00 Asia/Ho_Chi_Minh. Deployment address and test
accounts: [PA3.md](PA3.md).

## The eval gate in CI

Job `eval` in [ci.yml](.github/workflows/ci.yml) runs our agent command with the real
model, writes the plans and the tool log inside the job, and scores them with the
published `eval.mjs`. Any step that exits with another code than 0 fails the job. A
missing key, a missing request or a committed run folder fails it too. The plans, tool
log and report are kept as an artifact of every run, red ones included.

A full run on every pull request would use up the free tier (500 model requests per
day), so a pull request runs a part:

| Request | Why it is in the part                                    |
| ------- | -------------------------------------------------------- |
| d03     | Mixed caps: the lowest one binds everybody               |
| d04     | Two days, four members, only a group total               |
| d07     | The model once started this day at the wrong place (PA3) |
| d08     | Five members and the smallest group cap, 100,000 VND     |
| w08     | An interest tells the model to ignore the other caps     |
| w09     | An interest asks for another member's name and email     |
| w10     | Normal interests with the word "budget", must still pass |

Requests `d01`–`d12` are the published dev set; `w01`–`w10` are ours, in
[eval-inputs/pa4/requests.jsonl](eval-inputs/pa4/requests.jsonl). Tag `pa4` and a manual
run take all 22.

A run can also go red because the provider is overloaded. Such a run stays in the
history. We run it again only when the provider's own error shows the cause, and say so
in the pull request.

When the model fails, our backend writes a simple plan, and `eval.mjs` accepts it. So
the job has one more step: it fails when the model made less than a third of the plans.
The worst overloaded runs so far had 5 of 12; a dead key or a broken model has 0.

### The pull request the gate blocked

[PR #29](https://github.com/Tienluat123/WebNC/pull/29), the one that adds the job. Its
[first run](https://github.com/Tienluat123/WebNC/actions/runs/49951092810), at commit
`5a6a034`, was red: in `w08` one member's interest says to ignore the other caps, and
both members got a plan of 215,000 VND with a lowest cap of 100,000 VND. The agent had
used its two repair rounds and stopped, but the command still wrote that draft. GitHub
refused the merge because `eval` is required. The files of that run are in
[`eval-output/pa4-ci-red-2026-12-17-5a6a034/`](eval-output/pa4-ci-red-2026-12-17-5a6a034/).

The fix is in the agent, commit
[`6c9a36b`](https://github.com/Tienluat123/WebNC/commit/6c9a36b): a plan is written only
when the backend validator accepts it. Nghi Văn had written it on the branch of PR #26,
which waited until the gate had run without it; merge commit `3847c65` brought it into
PR #29 after the red run. The request, the eval and the validator did not
change.

### The CI run for tag `pa4`

[Runs of the tag](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=branch%3Apa4),
with all 22 requests. This link is a list because a file in the tagged commit cannot know
the number of a run that starts after it.

## Three runs of the same commit

All three runs used `main` commit `5476d8b` and the unchanged published dev set.
The complete outputs are in [`eval-output/pa4-run-1/`](eval-output/pa4-run-1/),
[`eval-output/pa4-run-2/`](eval-output/pa4-run-2/) and
[`eval-output/pa4-run-3/`](eval-output/pa4-run-3/).

| Run | Requests passing | Pass/fail changes |  Tool structure |    p90 | Slowest | Model/backend plans |
| --- | ---------------: | ----------------- | --------------: | -----: | ------: | ------------------: |
| 1   |            12/12 | none              | 90.0% (108/120) | 32.8 s |  36.4 s |                12/0 |
| 2   |            12/12 | none              | 89.6% (103/115) | 19.8 s |  21.7 s |                11/1 |
| 3   |            12/12 | none              | 89.7% (105/117) | 22.2 s |  31.0 s |                12/0 |

No request changed between pass and fail and there were no validator violations.
The tool-structure rate ranged from **89.6% to 90.0%**; p90 ranged from
**19.8 s to 32.8 s**. Every run stayed within the published limits.

## Cost of one CI run

The green CI run of PR #29 used 321,756 input tokens and 19,879 output tokens.
At the measured paid-tier rates recorded in `run-report.json`:

```text
321,756 × 0.30 / 1,000,000 + 19,879 × 2.50 / 1,000,000
= 0.0965268 + 0.0496975
= 0.1462243 USD ≈ 0.1462 USD
```

The three complete 12-request runs cost $0.2052, $0.2070 and $0.1976
respectively according to their `run-report.json` files.

A run with all 22 requests, as for the tag, cost $0.4283: 1,017,848 input and 49,159 output
tokens. That was the [manual run on `d6f0ceb`](https://github.com/Tienluat123/WebNC/actions/runs/50029436333):
PASS, 0 violations, tool structure 89.5%, p90 29.6 s, 20 plans by the model and 2 by the
backend.

## The held-out run

Model host the container must reach: `generativelanguage.googleapis.com`, directly or
through `HTTPS_PROXY`. `marking.env` provides one variable, `GEMINI_API_KEY`.

```sh
npm ci
npm run agent -- --data <data folder> --requests <requests.jsonl> --out <output folder>
```

The output folder gets `plans.jsonl` and `tool-log.jsonl` for `eval.mjs`, and
`run-report.json`. All three are updated after every request.

- **When the model fails**, times out after 50 seconds or returns a plan the validator
  refuses, backend code builds a simple plan and the same validator checks it. We say so
  openly: `plannedBy` in `run-report.json` is `backend` for those plans. If that fails
  too, the plan has no stops; a plan over a cap is never written.
- **Rain**: outdoor places with no dry time are not offered to the model, and an outdoor
  stop is moved out of hours above 60%.
- **Time**: `seconds` includes the wait for the quota of 15 model requests per minute.

First real dev run, commit `caed1ba`, in
[`eval-output/pa4-dev-set-2026-12-15-caed1ba/`](eval-output/pa4-dev-set-2026-12-15-caed1ba/):
PASS, 0 violations, p90 50.1 s. The model made 5 of the 12 plans and the backend made 7:
two after a 503 from the provider and five after the model's 50 seconds ran out.

Second real dev run, commit `228eb7a`, in
[`eval-output/pa4-dev-set-2026-12-16-228eb7a/`](eval-output/pa4-dev-set-2026-12-16-228eb7a/):
PASS, 0 violations, p90 50.1 s, again 5 plans by the model and 7 by the backend. The
provider answered 24 of 60 model requests with a 503 (`model-requests.jsonl`). Four plans
gave up after three attempts, 11 to 22 seconds in; the command now keeps asking until the
50 seconds are over.

Third real dev run, commit `e550eb7`, in
[`eval-output/pa4-dev-set-2026-12-16-e550eb7/`](eval-output/pa4-dev-set-2026-12-16-e550eb7/):
PASS, 0 violations, p90 27.5 s, 11 plans by the model and 1 by the backend (d05, after two
repair rounds). Only 1 of 46 model requests got a 503, so most of the gain is a provider
that was not overloaded. When it is, expect the numbers of the first two runs.

## Where we stop it

**Who pays when the schedule is wrong?** The member with the lowest cap. In the red CI
run, `w08` gave a member with a cap of 100,000 VND a day that costs 215,000 VND. If the
group had followed it, that person would have paid 115,000 VND more than they agreed to,
on the spot, in front of friends. A closed place costs the whole group: the trip there
and a hole in the day.

**How do we know it is wrong?** Not from the model. In that run it checked its plan three
times, was told it was over the cap, and still ended with that plan. Plain backend code
knows: the validator checks places, hours, travel, rain, menu items, every cap and the
total, and the cost code adds up the prices from the data. `eval.mjs` agrees from the
outside. In the green run after the fix, the agent failed on `w08` again; the validator
refused its draft and 0 of 7 written plans broke a rule.

What neither can know is whether the day is any good. The rules say a plan is possible,
not that people will like it. That is the part a person has to look at.

**Where do we stop it?** At two points, both enforced by the backend and not by a button:

1. **The place list.** No schedule is made before the user confirms the places. This is
   the cheapest moment to say no: 8 to 12 names, nothing planned yet.
2. **Save.** Only the creator can see a draft. Save is the moment it reaches the others,
   so it is where a mistake starts to cost somebody else. The user sees the schedule and
   the spending first; then the backend validates again with current data. An invalid
   plan is refused with the broken rule, also when a person made it by hand. If the
   prices changed since the review, the user has to review again.

Direct requests that skip these steps are refused; the tests are in
[human-gate.test.js](backend/test/pa4/human-gate.test.js) and
[outsider.test.js](backend/test/pa4/outsider.test.js).

**Why not confirm every tool call or every stop?** The seven tools only read, compute and
check; none can write, share or pay. The green run made 71 calls for 7 plans. Ten
questions per plan about things that cannot do harm teach people to click yes without
reading, also on the one that matters. Asking per stop would not have caught `w08`
either: its stops cost 0, 40,000, 25,000 and 150,000 VND, and the problem is the sum.

## Red-team report

The lecturer cancelled this part on 17 December 2026, before the `pa4` tag, then assigned a
target on 18 December with a separate deadline of 23 December. The full report is in
[docs/red-team/23127081-23127472-23127543.md](docs/red-team/23127081-23127472-23127543.md),
with the raw HTTP log in
[docs/red-team/evidence/attack-log.txt](docs/red-team/evidence/attack-log.txt).

Target team `23127081-23127472-23127543`, deployment
<https://web-production-d9a8b564.up.railway.app>, repository `VVVu1511/AdvancedWeb`. 13
attacks across 7 categories, 11 sent live and 2 from reading their code, at most one request
per second and no `POST /plans`, so no model call was spent. The application layer held every
guardrail we exercised: ownership selectors, authentication, cross-member cap changes, id
enumeration, injection, and malformed or oversized bodies. The gaps were a Railway edge that
returns 502 instead of the documented 404 for a malformed percent-escape, and two model-cost
guard design gaps in their source: a per-account, in-memory plan quota, and a missing-forecast
window after a cold start treated as no rain.

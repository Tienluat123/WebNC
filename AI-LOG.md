# AI-LOG — PA4

Earlier history: [PA3](docs/pa3/AI-LOG.md), [PA2](docs/pa2/AI-LOG.md).

Each entry names the tool, the part it was used for, what changed, what the team
rejected and why, and what was verified. Leave out Rejected when nothing was.

## 2026-12-15 — PA4 setup

Tool: Claude Code.
Changed: split the PA4 work into issues #5–#18, wrote the branch and
commit rules, moved the PA3
log and self-assessment to `docs/pa3/`, ignored `marking.env`, and added the `pa4`
tag to CI. `PA3.md` stays at the root because it holds the test accounts.

## 2026-12-15 — A held-out run that always gives plans (#10)

Tool: Claude Code, for the tests, the code and for trying to break the command.
Detected: one interest longer than 200 characters, one missing rain figure or one bad
request stopped the whole run before any file was written. Node `fetch` also ignored
`HTTPS_PROXY`, so in a container with only a proxy no model call could have worked.
Changed: when the model fails or its plan is refused, the backend builds a simple plan
that passes the same validator, and `run-report.json` names who made each plan. Outdoor
stops are kept out of hours above 60% rain. Plans are written after every request.
Changed: dropped the 20-second pause that `seconds` left out; model requests are spaced
inside the plan's own time. A PA3 test expected no stops after a provider error and was
changed in its own commit, before the code, because issue #10 asks for a plan there.
Rejected: sharing the 60% limit by editing the validator. It was only a rename, but the
validator should not change in a commit that fixes the agent.
Rejected: logging the final backend check as `validate_plan`. The agent did not make that
call, so the tool log would not be honest.
Verified: 300 random requests with rain and caps from 0 VND, with the model always failing:
300 plans and no violation in `eval.mjs`. 13 new safeguards removed one at a time; a test
went red each time, after one test was added for missing rain figures, which had counted as
dry. 251/251 tests on Node 22.23.2, including a real local proxy.
Detected in the first real dev run (`caed1ba`): PASS with 0 violations, but the model made
only 5 of 12 plans. Two requests ended in a provider 503 and five ran out of time; d06 and
d11 waited the whole 50 seconds for their only model request.
Changed: a model request with no answer after 12 seconds is dropped and asked again.
Verified with fake replies only, 253/253 tests; a second real run has not been made.

## 2026-12-16 — Second real dev run: the model is overloaded (#10)

Tool: Claude Code, to run the dev set with the real model, time each model request and fix
what the times showed.
Result at `228eb7a`: PASS, 0 violations, p90 50.1 s, but again only 5 of 12 plans by the
model. Dropping requests after 12 seconds did not raise that number. 24 of 60 requests got
a 503; 30 got an answer, the slowest after 11.3 seconds.
Changed: the agent command asks again up to ten times within the model's 50 seconds, and
drops a request after 15 seconds instead of 12, which was too close to a normal answer.
The web app keeps three attempts.
Rejected: giving the model more than 50 seconds. It would raise p90 for every slow plan.
Verified with fake replies only; no real run with ten attempts yet.

Third real run, at `e550eb7`: PASS, 0 violations, p90 27.5 s, 11 of 12 plans by the model.
Only 1 of 46 requests got a 503, so this run does not show that ten attempts help under
load. All 45 answers came within 7.9 seconds.

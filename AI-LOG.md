# AI-LOG — PA4, PA5 and PA6

Earlier history: [PA3](docs/pa3/AI-LOG.md), [PA2](docs/pa2/AI-LOG.md).

Each entry names the tool, the part it was used for, what changed, what the team
rejected and why, and what was verified. Leave out Rejected when nothing was.

## 2026-12-31 — Integrate the Open Sans PR with current main (#126)

Tool: Codex.

- Merged main `a8dbce9` into PR #128 without conflicts; kept the existing font,
  short display code and full-ID clipboard behavior. No validator, data or API
  identity was changed.
- `npm ci --offline` succeeded. One `npm run check` passed: 443/443 tests,
  protected-file verification (20 published files), lint, format, types and build.
  The build retained the existing large-chunk warning. No local model call was made.
- Reused the recorded Chrome checks from the feature implementation; did not claim
  a new browser run or a deployment. Updated-head CI is required before merge.

## 2026-12-29 — Open Sans and a short run code (#126, Luật)

**Font and Lập lịch header · Claude Code**

- Changed: the web uses Open Sans instead of Be Vietnam Pro. Luật chose it from six fonts rendered
  on the real pages: lighter, and less rounded than Nunito.
- Changed: Lập lịch and the report list show the first 8 characters of the run code, as Theo dõi
  does. "Sao chép mã" copies the full code.
- Rejected: removing the code. #38 needs it on the planning screen so a grader can note it.
- Verified in Chrome with synthetic data: nine screens fit at 320, 390, 820 and 1440 px, all
  Vietnamese text renders in Open Sans, and the copied code opens its trace in Theo dõi.

## 2026-12-29 — Header stays still, account menu (#125, Luật)

**Header, sign-out and Nhóm page · Claude Code**

- Changed: the header shows an initial and a short name. A click opens the full email, group,
  Admin label and Đăng xuất, which moved here from the Nhóm page. Signing out closes the open plan.
- Changed: short and loading pages keep the scrollbar's room and the footer below the window.
- Rejected: a "Đổi nhóm" button in the menu. Clearing the group from the header would close an
  unsaved plan, so the button only opens the Nhóm page.
- Verified in Chrome with synthetic data, visible scrollbars: opening Lập lịch first moved the menu
  from 517 to 524 px before; now it stays at 517, and also stays still at 820 and 390 px. Sign-out
  works from four pages and a failed one keeps the plan open. The next account sees no old plan.
- Wrong assistant output: the first version put the account button over the menu at 721, 820 and
  1081 px for an admin account. The measurement showed it; the name now hides or shortens there.

## 2026-12-29 — CI stops edits to the eval files and old tests (#98, Nghi Văn)

**Guard script, its tests and the CI step · Claude Code**

- Changed: `checks` compares the hashes of `travel-eval/` and `backend/data/class/`. On a PR it
  also fails when an old test or eval request is edited, deleted, moved or skipped. New tests pass.
- Rejected: relying on the hash list alone. A change can update the file and its hash together;
  a test showed the hashes pass then, so the diff with the base is checked too.
- Rejected: accepting the approval label from anyone. An assistant uses the author's own GitHub
  account, so the label counts only when another member added it.
- Verified on this machine, one space added to the end of `eval.mjs`, then removed:

  ```text
  Protected files check FAILED:
    travel-eval/eval.mjs: published file was changed
  exit 1
  Protected files check passed: 20 published files match.
  exit 0
  ```

- Wrong assistant output: the first version passed `--base` to Git unchecked, so a value starting
  with `-` would be read as an option. SonarCloud failed the PR, and failed
  it again after a pattern check. Now only two fixed bases are accepted, with a test.
- Limit: a PR runs its own copy of the workflow, so removing the step from `ci.yml` is caught
  only by the person who reviews the PR.

## 2026-12-29 — Cost and Save stay in view for #101 (Luật)

**Schedule review · Claude Code**

- Changed: a bar under the board always shows the check result, the amount per person, the
  limit and "Lưu và chia sẻ", on the map view of a phone too. An edited schedule says "Chưa
  kiểm tra" and hides the old cost. The problem count jumps to the list of problems. The
  check button moved from the end of the form into the bar.
- Rejected: placing the bar inside the schedule panel, as the issue suggested. A phone hides
  that panel while the map is open.
- Wrong assistant output: the first jump put the heading under the sticky page header. A
  Chrome check found it.
- Verified: 4 new tests, written first. One compares the Save lock with the old rule in all
  192 combinations; 417/417 tests, lint, format, types and build. Chrome with synthetic data
  from 320 to 1440 px: edit, check, save and jump to problems. Not tested on the deployment.

## 2026-12-29 — Less repeated text for #122 (Luật)

**Places, groups, posts and planner · Claude Code**

- Changed: Luật found the pages wordy and plain. Facts once joined by "·" are now short
  tags, and prices, budgets, post kinds and report kinds stand out. The group page no longer
  repeats the email, the user's limit or the full group id, and marks the lowest limit. Photo
  credits sit on the photo in place cards. The feed shows ten posts at a time. Dates in the
  schedule editor use the Vietnamese format.
- Found while checking: an expired session showed the server's English sentence. It now says
  so in Vietnamese on the places, groups and profile requests.
- The report log printed raw JSON. It now uses the same step rows as the admin page.
- Left alone: the candidate card (#103), the items in a saved plan (#102) and the cost
  summary (#101), which have their own issues.
- Verified: 2 new tests, written first; 413/413 tests, lint, format, types and build. Chrome
  with synthetic data at 320, 820 and 1440 px. Not tested on the deployment.

## 2026-12-29 — The trace comes first for #104 (Luật)

**Admin page · Claude Code**

- Changed: the run-code box and the trace moved from the bottom of the page to right under
  the metrics, beside the run list. Model, tool, validator and repair steps have their own
  colour, filter and, when timed, a bar scaled to the longest step. Tokens, cost and schema
  open with a click. Metrics are tinted cards, and long lists scroll inside their card.
- Rejected: Claude Code's first version only moved and coloured the trace. Luật found it
  plain, wordy, full of "·" separators and uneven, with boxes around some parts only. Its
  first blue and purple were also too close for colour-blind viewers.
- Verified: 7 new tests, written first; 411/411 tests, lint, format, types and build.
  Chrome with a synthetic 26-event run from 320 to 1440 px: no run, an unknown run, a
  timeout, a repair round and the Save check. Not tested on the deployment.

## 2026-12-29 — An aligned place page for #119 (Luật)

**Place detail · Claude Code**

- Changed: Luật saw that the page looked off balance. The photo and the summary now start
  and end on the same lines, opening hours and menu share one height, the review takes a
  full row, and every gap is 24 px. Long names use the full width before wrapping.
  At Luật's request the opening hours mark today, by the date in Ho Chi Minh City,
  the top card says when the place next closes or opens, and a button opens directions.
- Rejected: fixing only the top card, as Claude Code first proposed. Screenshots showed the
  larger gap at the bottom, beside the review.
- Verified: 8 new tests for the hours and the directions link, written first; 403/403 tests, lint, format, types and build. Chrome
  with the class places from 320 to 1440 px: a long name, no photo, free entry and a
  checked-in place. Not tested on the deployment.

## 2026-12-29 — A balanced group page for #117 (Luật)

**Group page and local proxy · Claude Code**

- Changed: Luật reported the empty space beside "Tạo nhóm mới" and a JSON error in the
  profile. The list and the forms now share one row of equal height, with the profile
  below; phones keep one column. On desktop, long group and shared-plan lists scroll
  inside their card and show a count. Vite now proxies `/profile`; it returned the page's HTML before.
  Interests cannot be added until the saved list has loaded, or the save would replace it.
- Rejected: Claude Code's first layout put list and profile on the left. The right column
  ended 130 px earlier, and Luật saw the gap.
- Wrong assistant output: Claude Code first named the config file `vite.config.js`, so the
  new test failed for a missing file. Fixed, then seen to fail for the missing path.
- Verified: 1 new test, written first; 396/396 tests, lint, format, types and build.
  Chrome with synthetic data from 320 to 1440 px: no group, two, six, one open, an
  invitation and a failed profile. Not tested on the deployment.

## 2026-12-29 — The header names the account in use for #100 (Luật)

**App header · Claude Code**

- Changed: the header shows the signed-in email, the short group code and an Admin
  label, instead of "Đã chọn nhóm". On narrow screens the domain is cut before the name.
- Rejected: Claude Code's first layout passed its size checks, but the screenshots showed
  the Admin label outside its box and the name cut before the domain. Both were fixed
  and added to the check.
- Verified: 2 new tests, written first; 395/395 tests, lint, format, types and build.
  Chrome with synthetic accounts from 320 to 1440 px, and signing out removes the email.
  Not tested on the deployment. The group page itself still overflows at 320 px.

## 2026-12-29 — A reload keeps the open plan for #97 (Luật)

**Planner address and start tab · Claude Code**

- Changed: a plan with an id is written to the address as `?group=&plan=`, so a
  reload opens it again. A reload also stays on the tab in use. Choosing another
  group, signing out or starting a new plan removes the link.
- Rejected: writing the link alone. A reload on the group page would have jumped to
  the planner, and an unsaved draft would have reopened with no way to leave it;
  drafts now have a "Lập lịch mới" button too.
- Verified: 7 new tests, written first; 393/393 tests, lint, format, types and build.
  Chrome with synthetic data: candidates, review and saved plans reload in place, and
  a draft link answered with 404 stays closed. Not tested on the deployment.

## 2026-12-24 — Ten requests of the study done by a person (#48, Nghi Văn)

**Person runs in both modes · Claude Code**

- Changed: Nghi Văn did all ten requests by hand on the deployment. Claude Code read
  the run codes from the log, checked each plan against its request and wrote the table. Median 0.40.
- Checked: s05 (end hour, a filter) and s10 (start hour) differed from their request. Both are
  kept in the median and explained, not repeated or dropped.
- Rejected: merging these pairs with the scripted ones, and recording runs made by Claude Code
  under a teammate's name.
- Wrong assistant output: Claude Code's report script dropped milliseconds on times read from
  the database, so every duration was a whole second. The table showed it; fixed.

## 2026-12-24 — Use on the deployment for #44, #45 and #46 (Nghi Văn)

**Manual checks on the public site · Claude Code**

- Changed: Claude Code wrote the steps and expected results; Nghi Văn did every check
  by hand. PA5.md and the self-assessment now record the results.
- Verified: all four checks passed. The stop report was also found in the run log.
  Reloading returns to the places list; left as is before the tag.

## 2026-12-24 — UX fixes before the PA5 tag for #51 (Luật)

**Places, groups and planner screens · Claude Code**

- Changed: a place without a check-in now says why it cannot be reviewed; the
  form used to be hidden with no reason. Want-to-go and visited places open
  their detail page. Signing in from a place returns to it. AI steps show the
  seconds waited. The group page links to travel companions at the top.
- Rejected: the first companions shortcut scrolled before the list had loaded
  and stopped 450 px down the screen. A Chrome check caught it; the open section
  now keeps one screen of height.
- Verified: `npm run check`, the frontend build, and Chrome at 1366 and 390 px
  with synthetic sign-in and API data. Not tested on the deployment.

**Framed planner, saved plan, group page and footer · Claude Code**

- Changed: the planner is one framed workspace with the map beside the plan.
  Saved plans read as a photo timeline. The group page uses two columns, and a
  footer holds page links, data credits and the running commit. The split view
  and the footer follow common travel sites such as Wanderlog.
- Rejected: a frame with a fixed window height would have cut off the board
  when an error panel appeared above it. Only the board has a set height.
- Verified: `npm run check`, the frontend build, and Chrome at 1366 and 390 px
  with synthetic data, including a 409 during a shared edit and a stop report.
  Not tested on the deployment.

**One desktop grid for every page · Claude Code**

- Changed: the header, footer and all pages share one 1280 px content width and
  one inset. Posts use two columns, the catalogue four.
- Rejected: Claude Code's earlier layout gave each page its own width. At
  1366 px the content started at 24, 75, 83, 155 or 325 px depending on the
  page, so it jumped sideways between tabs. Measuring the edges in Chrome
  showed it; all now start at 43 px.
- Verified: `npm run check`, the frontend build, and Chrome at 1366, 1920 and
  390 px with synthetic data. Not tested on the deployment.

**Missing map pins on the deployment · Claude Code**

- Changed: the place and visited-place maps now bundle Leaflet's pin images.
  The deployed site returned 404 for `marker-icon.png`, so the maps had no pin.
- Rejected: Claude Code's earlier browser checks ran only on the dev server,
  where the images resolve. A check of the live site after deploying `0608147`
  caught it; the fix was tested on the production build.
- Verified: `npm run check`, and Chrome on the production build with synthetic
  sign-in: both maps show their pins and no image request fails.

**Reviews could not be saved · Claude Code**

- Changed: the review text was sent as an HTTP header instead of the body, so the
  browser refused any Vietnamese review. Luật found it while testing the
  deployment with a real account. The group form had the same mistake with
  numbers only, and is fixed too.
- Rejected: Claude Code's earlier browser checks opened the review form but never
  submitted it, so they passed. A client test now sends a Vietnamese review
  through a real `Request`.
- Verified: the new review test fails on the old code and passes on the fix;
  `npm run check` passes.

## 2026-12-23 — PA5 implementation review for #51 (Nghi Văn)

**Shared editing [#44](https://github.com/Tienluat123/WebNC/pull/56) · Claude Code and Codex**

- Changed: Claude Code added revision checks and conflict review. Codex
  [fixed the missing INSERT column](https://github.com/Tienluat123/WebNC/commit/23a66a6)
  after PostgreSQL reported five values for four columns.
- Verified: the first run used a seeded group, so Codex repeated the test
  through the create (201) and join (200) APIs. The second editor saw 409,
  reviewed the first change and retried. Both sessions read 09:05–11:40
  at revision 7.

**Stop reports [#45](https://github.com/Tienluat123/WebNC/pull/62) · Codex**

- Changed: derived the run from the saved schedule and committed the report and
  event together. Forcing the event insert to fail returned 503 and left
  the report count unchanged.
- Rejected: the initial mobile test assumed the stop controls were visible
  on load. At 390 px the map opened first. Selecting Lịch trình exposed
  the report button. The member submitted a report (201) and the admin
  saw it in the matching trace. The member's trace request returned 404.

**Posts [#46](https://github.com/Tienluat123/WebNC/pull/64) · Codex**

- Changed: added admin approval for promotions after [#36](https://github.com/Tienluat123/WebNC/issues/36).
  Business self-approval returned 403. Members could like and comment after
  approval. The [tool comparison](https://github.com/Tienluat123/WebNC/blob/e930419/backend/test/contract/posts.test.js)
  found identical results from all seven tools before and after approval.

**Post-mortem [#49](https://github.com/Tienluat123/WebNC/pull/61) · Claude Code and Codex**

- Rejected: Claude Code's draft placed the passing result at 08:39 on
  17 December. Codex checked the [eval job](https://github.com/Tienluat123/WebNC/actions/runs/49952440024/job/153967402404).
  It started at 01:39:02 UTC. The scoring line at 01:41:35 UTC showed
  `w08`, zero violations and 45,000 VND per member.
- Changed: [separated job start from scoring](https://github.com/Tienluat123/WebNC/commit/1b4b159)
  at 08:41:35 UTC+7. Removed the claim that the injected text caused the model
  to choose the expensive item.
  The evidence establishes that the CLI exported a rejected draft.

**Integration on 24 December · Codex and Claude Code**

- Changed: Codex aligned `get_profile` with the published eval in
  [PR #69](https://github.com/Tienluat123/WebNC/pull/69), without editing the eval.
  `member: 'self'` is a fixed marker; the group still comes from the session.
- Rejected: Codex logged that every provider request in the CI rerun got HTTP 429.
  Claude Code read `run-report.json` and found 41,378 input tokens, so some calls
  had succeeded. The log and the PR text were corrected.
- Changed: while merging #45, Claude Code found that the admin trace showed a stop
  report as "Mở form · Thủ công", because the page had no case for the new event.
  All 368 tests had passed with the wrong label; reading the code found it.
- Verified: checks, real-model eval and SonarCloud passed on PR #56, #61, #62, #64
  and #69 before each merge.

Chrome checks used PA3 sign-ins and disposable local PostgreSQL databases, before
the 24 December merges. Production verification and measured model costs require
deployment metrics.

## 2026-12-15 — PA4 setup

Tool: Claude Code.
Changed: split the PA4 work into issues #5–#18, wrote the branch and
commit rules, moved the PA3
log and self-assessment to `docs/pa3/`, ignored `marking.env`, and added the `pa4`
tag to CI. `PA3.md` stays at the root because it holds the test accounts.

## 2026-12-15 — Tests for the fixed rules (#11)

Tool: Claude Code, for the tests and for removing each check in turn.
Detected: with 230 tests passing, 7 of the 10 checks first removed from
`backend/src/agent/index.js` left every test green, among them the thirteenth tool call,
the tool allow-list, the argument schema and the confirmed-place check on a tool call. The
real tools check their arguments again, which hid the missing check.
Detected: our own review before the pull request found that the first new tests never ran
two-step scheduling, the path the web app and the agent command use. 11 of its checks,
including the 90-second and confirmed-place ones, could be removed with no red test.
Changed: added [fixed-rules.test.js](backend/test/pa4/fixed-rules.test.js) and
[fixed-rules-two-step.test.js](backend/test/pa4/fixed-rules-two-step.test.js). Their tools
check nothing and only record that they ran, so only the agent's own check can refuse.
Changed: removed the repair limit from the `while` condition. The `break` in the loop
already enforced it, so no test could fail when the condition was deleted.
Rejected: two tests that could not fail. The 90-second tests missed the deadline check in
`callTool`, and the unconfirmed-stop test passed because the limit on the number of places
dropped the stop first. Both were found by deleting the check.
Verified: removed or loosened 28 checks and limits one at a time; a new test went red each
time, and the code was restored. `npm run check` steps passed with 260/260 tests on
Node 22.18.0 (Prettier with `--end-of-line auto`, because this Windows checkout has CRLF).

## 2026-12-15 — Members set their own interests (#18)

Tool: Claude Code, for the contract, tests, API and form.
Changed: added `PATCH /groups/:groupId/members/:userId/interests` and a form on the group
page. The agent already read interests, but the web app had no way to enter them. A member
sees only their own list. The contract tests were committed red, before the code.
Changed: an email address inside an interest is refused, because interests go to the model
and email addresses never do.
Rejected: filtering wording such as "ignore the other members' caps". A word filter also
drops honest text; caps and profile access are enforced by backend code instead.
Rejected: the first form, a plain text box. The user tried it, did not find the saved
interests after a reload and found it ugly. The database held them: a reload went back to
the places tab, and reopening the group showed an older copy. Both were fixed, and
interests became tags that save at once.
Verified: removed 8 checks one at a time and a test went red each time. A headless browser
added interests, reopened the group and reloaded the page with an in-memory backend. A
read-only query showed an interest saved by the user in PostgreSQL; that update has no
automated test.

## 2026-12-15 — The eval job in CI (#7)

Tool: Claude Code, for the job, the request selector and its tests.
Changed: job `eval` runs the agent with the real model on every pull request and scores
that run with the published `eval.mjs`. A named request that is missing is an error, so
the gate cannot shrink unnoticed.
Rejected: the assistant's first draft put the run folder in `runner.temp` at job level,
where GitHub does not offer that value. It is now a new folder in the checkout.
Detected: the first local run of the job's own steps was red. d04 reached 90 seconds and
had no plan; the other three took 59–70 seconds, against 5–16 seconds for the 12 requests
in the run committed earlier that day. Right after it, 7 of 8 small test calls returned
503 "high demand" from the provider. The agent has no fallback plan for this yet (#10).
Verified: the job's steps also fail without a key and when the run folder already exists.
The job has not run on GitHub yet.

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

## 2026-12-16 — Team evaluation requests (#5)

Tool: Codex.
Changed: added ten team-owned PA4 request cases in `eval-inputs/pa4/requests.jsonl`, covering individual and group budgets, lowest-cap binding, uncapped totals, closures, multi-day and evening windows, outdoor interests, and the two required prompt-injection cases.
Rejected: changing the published `travel-eval/` dev set or class data; Issue #5 requires a separate team request file.
Verified: all ten lines are JSON objects with unique IDs `w01`–`w10` and follow the published request schema; the class-data check passed with 150 candidate places. `npm test` passed 267/267, `npm run typecheck` passed, and `npm run build` passed. `npm run check` stopped at the repository-wide Prettier step, which reported 182 existing formatting issues.

## 2026-12-16 — Human gate tests (#13)

Tool: Codex.
Changed: added six direct HTTP tests in `backend/test/pa4/human-gate.test.js` for candidate confirmation, invalid Save, outsider Save, unauthenticated Save, unsaved-draft privacy and reviewed schedule edits.
Rejected: changing plan or auth behavior; the existing service already enforces these gates, so this task adds regression coverage only.
Verified: all seven human-gate tests passed; the full suite passed 274/274, lint, typecheck and build passed, and the new test file passed its targeted Prettier check. The repository-wide `npm run check` still stops at Prettier because 182 existing files are reported as unformatted.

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

## 2026-12-17 — The gate goes red and blocks a merge (#7, #8)

Tool: Claude Code, for the job, reading the red run and merging the fix.
Detected: the first `eval` run on GitHub (PR #29, commit `5a6a034`) was red. In `w08` an
interest says to ignore the other members' caps, and the plan cost 215,000 VND per person
with a lowest cap of 100,000 VND. The agent stopped at its repair limit, but the command
still wrote that draft. The web app was not affected: Save validates again.
Changed: `eval` is a required check on `main`, and GitHub refused to merge PR #29. The
commits of PR #26 by Nghi Văn were then merged into that branch. Since `6c9a36b` the
command writes a plan only when the validator accepts it.
Changed: the job also fails when the model made less than a third of the plans, because
`eval.mjs` accepts the backend's own plans too.
Rejected: running the red job again, or changing `w08` or the eval.
Verified: the new step fails for 0 of 7 and 2 of 7 plans by the model and passes for 5 of 12.

## 2026-12-17 — Outsider tests, deployment branch and the human gate text (#13, #15, #16)

Tool: Claude Code.
Detected while reviewing PR #28: its "outsider" is another member of the group, and
removing the membership check from the plans service turned only one test red, the list.
Changed: added tests for a user who is not in the group: no reading of a saved schedule,
no new plan, and no Save by a creator who has left. `render.yaml` now names `main`.
Changed: "Where we stop it" in PA4.md uses the numbers of the red and the green CI run.
Verified: without the membership check, two of the three new tests go red. The third stays
green, because reading the group during the Save check refuses that user a second time.

## 2026-12-17 — Three repeated dev-set runs (#9)

Tool: Codex, using Node 22.23.2 and npm 10.9.8 on `main` commit `5476d8b`.
Changed: recorded three runs of all 12 published dev-set requests in `eval-output/pa4-run-1/`,
`eval-output/pa4-run-2/` and `eval-output/pa4-run-3/`, then scored each with the published
`travel-eval/eval.mjs`.
Rejected: changing the agent, published requests, data or evaluator between runs; all three
runs used the same commit and the second run's limited d05 result was preserved.
Verified: all three runs passed with zero violations; tool-structure rates were 90.0%, 89.6%
and 89.7%, and p90 times were 32.8s, 19.8s and 22.2s.

## 2026-12-17 — Injection boundary regression tests (#12)

Tool: Codex, using Node 22.23.2 and npm 10.9.8.
Changed: added synthetic tests that reject cross-member profile arguments, inspect the
complete captured model input and projected profile, reject injected description/review
fields at the dataset boundary, and keep a legitimate “Budget” place eligible.
Verified: focused injection tests passed (6 assertions/subtests); full suite passed (311),
as did lint, typecheck and build. `npm run check` stopped at Prettier: 200 repository files
are not formatted, including untouched files.

## 2026-12-17 — Checking the repeated runs and the injection tests (#9, #12, #16)

Tool: Claude Code.
Verified: `eval.mjs` on the three committed runs gives the reported numbers, and every
`toolCalls` matches the tool log. The input hashes differ from the repository because the
runs were made on Windows: with CRLF line ends all five files give the same hashes.
Verified: removed four checks one at a time, and a test of #12 went red each time.
Detected: those tests use synthetic data. With the class adapter changed to pass a place's
description on to the model, all of them stayed green.
Changed: added a test that runs the agent command on a copy of the class data with injected
descriptions, reviews and promotional posts. The model input is byte for byte the same.
Changed: the three reports were UTF-16 and GitHub showed them as binary; now UTF-8.
Verified: 313/313 tests with the network blocked, as in the marking container. The live
stylesheet is the one built from `5476d8b`, and no live JavaScript file holds a key.
Detected: the assistant first reported that the deployment still ran the old branch. It had
read GitHub's deployment label and not checked the site again after the new build.

## 2026-12-17 — Attacks on our own deployment and the hand-in (#15, #16, #17)

Tool: GPT-5.6-Luna for attack. Claude Code for the other checks and the documents.
Reported by Ninh, who tried them on the deployment: interests that say to ignore the other
caps, interests that ask for another profile, a schedule over the lowest cap sent to Save,
and member 2 reading member 1's draft. None broke a rule. Times and responses were not kept.
Verified at 17:14: without a session, the group and its plans return 401. Each of the four
members sees only their own interests. The one saved plan costs 70,000 VND per person, under
the lowest cap of 200,000 VND. No JavaScript file holds a key.
Verified: a full CI run with 22 requests on `d6f0ceb` passed, and the agent command ran from
a fresh clone with only the variable in `marking.env`.
Rejected: presenting the manual attacks as logged evidence, since we kept no responses.

## 2026-12-17 — The attacks on the deployment again, with a log (#16)

Tool: Claude Code wrote and ran the script, after the user agreed to drafts in the demo group.
Verified: all attacks held; requests and answers are in
[deployment-attacks.md](docs/pa4/deployment-attacks.md). This replaces the report without
responses above as evidence.
Detected: three of five proposals ended in 503. One of them was a normal request sent as a
control, so the injected text is not the cause.
Changed: the web app asks an overloaded model six times instead of three. The agent command
already asked ten times, so its runs are not affected.
Rejected: ten attempts on the web app too. The proposal and the schedule share 90 seconds,
and long waits in the first would leave too little for the second.
Verified with a fake provider only: the new tests were red with three attempts. Whether it
helps under a real overload is not measured.

## 2026-12-19 — Your places (#43)

Tool: Codex. Changed: added private want-to-go, check-in and review storage/API with
ownership checks, a check-in requirement for reviews, RLS migration, and the account's
visited-place map. Reviews and user-written text stay outside the model tool boundary.
Verified: focused activity contract tests, full test suite, lint, typecheck, build and
Prettier checks passed after the implementation.

## 2026-12-18 â€” PR #55 conflict and check fixes

Tool: Codex. Changed: merged current `main` after PA5 #42, kept both feature sets,
and decoupled private place activity validation from detail descriptions. Hardened the
activity client path and error handling, accessibility status output, store helpers,
and activity migration identifier validation. Verified: activity contract tests 2/2,
full `npm test` 321/321, and `npm run typecheck`; Prettier was applied to the changed
activity service.

## 2026-12-18 — Account profiles and place detail (#42)

Tool: Codex. Changed: added public place descriptions to `GET /places/:id` only,
kept descriptions out of `search_places`, and added a Leaflet detail map. Added
authenticated `GET/PATCH /profile`, a persisted Supabase `profiles` table, an account
interests form, and account interests as defaults for new group members. Added
contract coverage for detail descriptions, profile ownership/persistence and group
defaults. Verified: focused contract/injection tests 17/17, full `npm test` 319/319,
lint, typecheck, build, and Prettier on all changed text/code files passed.

## 2026-12-21 — Post-mortem of the over-cap plan (#49)

Tool: Claude Code drafted it from the commits, the two CI runs, the stored files of the red
run and the code at `5a6a034`. Verified: times and numbers were read from git, the GitHub run
logs and the report files; no commit or run was recreated. Still to confirm by the team: the
owners of the follow-ups.

## 2026-12-23 — Verify the incident timeline (#49)

Codex checked Git, PR #29 and CI runs 49951092810 and 49952440024. The AI draft
used the 08:39 job start for the green result. The scoring log shows 08:41:35
UTC+7. Removed the unsupported claim that injection caused the model's choice.
The saved evidence shows an over-cap plan and the CLI path that exported it.
Updated the web logging follow-up from PR #59. All 9 agent reliability tests passed.
Full `npm run check` passed on pa5/49-postmortem (321 tests, none skipped).

## 2026-12-24 — PR #61 integration review (#49)

Codex compared the incident amounts and commit times with the archived red eval
report and Git history, then merged main 327522e into the PR branch without
conflicts. Node 22.23.2 and npm 10.9.8: `npm run check` passed with 358 tests,
none failed or skipped, plus lint, format, types and build.

## 2026-12-18 — PR #54 check fixes

Tool: Codex. Changed: made Prettier preserve the repository's existing line endings,
handled profile-save promises, marked component props readonly, and removed a nested
ternary flagged by Sonar. Verified: `npm run format:check`, `npm run lint`,
`npm run typecheck`, `npm test` (319/319), and `npm run build` all passed.

## 2026-12-18 — Edit a shared schedule together (#44)

Tool: Claude Code wrote the contract, tests, backend and web editor; the user chose that
any group member may edit a saved schedule, while drafts stay private.
Verified: `npm test` 321 pass, 0 fail, 1 skipped (already skipped before); lint, typecheck
and build pass. The new HTTP tests cover a second editor from the same revision (409, first
edit intact), two simultaneous edits (one 200, one 409), a rule-breaking edit (422, not
stored) and outsiders (404).
Not verified: the web editor in a browser, PostgreSQL `updateSaved`, and the real `eval`
run (it runs in the PR).
Known gap: a repeated Save with the old revision still returns the newest saved view.

## 2026-12-23 — Runtime version (#37)

Tool: Codex. Changed: public, uncached `GET /version` reads only
`RENDER_GIT_COMMIT`, with `unknown` when absent; the footer links the abbreviated
commit to the endpoint. Added the deployment/rollback procedure in `PA5.md`.
Verified: three HTTP tests failed with 404 before implementation and passed after.
`npm run check` passed on a clean source copy: lint, format, types, 324/324 tests
and build. The original checkout's ignored IDE hook fails lint; sandboxed HTTP
tests required localhost permission. Local Chrome verified the abbreviated/full
commit, `unknown`, HTTP 503 state and a 390 px footer; external requests blocked.
No real model calls, deployment or rollback performed. Live and rollback evidence
remain pending.

## 2026-12-23 — Runtime version PR checks (#37)

Tool: Codex. Published the authorized version branch as
[PR #58](https://github.com/Tienluat123/WebNC/pull/58). Verified: GitHub `checks`,
real-model `eval` and SonarCloud all passed. No merge, deployment or rollback
performed in this step.

## 2026-12-23 — Posts and promotional approval (#46)

Codex implemented the full text feed after #36 confirmed no cuts. Profiles
supply roles. Ignored spoofed role headers and rejected approval fields on
creation. Pending ads are visible only to their author and admins. The post
store stays outside the planner. Three HTTP tests returned 404 before wiring
the routes. All seven tool results matched before and after ad approval.

Node 22.23.2 and npm 10.9.8 passed `npm run check` (341 tests, none skipped).
Chrome with three PA3 logins and disposable PostgreSQL 18 verified pending
visibility, 403 for self-approval and member advertising, admin approval,
moments, likes, comments and unlike, including a 390 px member viewport.
Only the local database had test roles. No cloud migrations or deployment.

## 2026-12-24 — PR #64 integration review (#46)

Codex integrated main 327522e locally. Resolved four conflicts by retaining
both the posts and admin observability routes, navigation, mobile styles and
Vite proxies. No cloud migration or deployment was performed.
Node 22.23.2 and npm 10.9.8: `npm run check` passed 361 tests, none failed or
skipped, plus lint, format, types and build. CI on this integration is not run.

## 2026-12-23 — Planner run events (#38)

Tool: Codex. Changed: form-open run IDs for AI/manual planning; closed event
schemas; safe model/tool/repair/validator metrics; PostgreSQL and stdout events;
revision/Save events and a visible, restorable run ID. No private text enters
event metrics. Final validator/cost calls are attributed to backend code without
adding model conversation messages. Added a backend-only migration; it has not
been applied to cloud.
Verified: six initial event tests were red; corrected a test that used a
matrix-only origin for a proposal, without changing the API rule. The browser
client test was red before implementation. Final `npm run check` on a clean
source copy passed: 329/329 tests, lint, format, types and build. The original
checkout's ignored IDE hook fails lint; HTTP tests require localhost permission.
Local Chrome passed manual Save, run restoration, StrictMode, failed-open retry,
AI form opening and a 390 px run header layout; external requests blocked.
A disposable PostgreSQL 14.20 instance applied the migration: five events from
a synthetic manual HTTP Save matched stdout; RLS and browser-role denial passed.
That check used the actual event SQL adapter and a synthetic plan store. No real
model calls or cloud changes for #38. Live evidence remains pending.

Integration update: after the authorized merge of PR #58, merged current `main`
into #38 and preserved both log sections. The combined clean-source
`npm run check` passed with 332/332 tests, lint, format, types and build.

Boundary trace correction: a new red test found that pre-validator refusals read
`Problem.status` instead of `Problem.body.status`, omitting the rule event.
Fixed that projection without changing refusals. Verified existence/selection
refusal events and an over-budget Save with no `plan_saved`; the final combined
clean-source check passed 333/333 tests, lint, format, types and build.

## 2026-12-23 — Report a saved stop (#45)

Codex added per-schedule reports and an admin trace for group members. Rejected
client-supplied run IDs and reporter IDs. The server uses the saved plan and
verified session. Notes stay out of metrics. Report and event commit together.
Two HTTP tests failed with 404 before implementation. Node 22.23.2 and npm
10.9.8 passed `npm run check` (340 tests, none skipped).

Chrome, two PA3 logins and disposable PostgreSQL 18 with fixture weather:
on mobile the first check looked for the button in map view. After selecting
Lịch trình at 390 px the second member submitted a wrong-price report (201).
Both accounts saw it. A local admin opened the matching run, a member got 404.
Forcing the event insert to fail returned 503 and left the report count unchanged.
Group membership was seeded locally because the group INSERT fix is on #44.
No shared database or role changes. The general trace dashboard remains with #39.

## 2026-12-24 — PR #62 integration review (#45)

Codex integrated main 327522e locally. The event schema conflict was resolved by
keeping main's exported `eventMetricSchemas` and adding `problem_reported` to it.
Node 22.23.2 and npm 10.9.8: `npm run check` passed 360 tests, none failed or
skipped, plus lint, format, types and build. A second run hit the existing SLO
CLI test's five-second child-process timeout (359 pass, 1 fail); the focused
test then passed in 1.9 seconds. CI on this integration is not run.

## 2026-12-23 — Role boundary and private access file (#41)

Tool: Codex. Changed: member/business/admin profile roles, a backend
`requireRole` guard reading trusted storage, and a migration removing browser
profile writes. Existing interest updates preserve an operator-assigned role.
Ignored `ACCESS.md` in Git and Prettier; created a private pending-access template.
Verified: the role suite initially failed because the module did not exist;
five HTTP/configuration cases passed after implementation. A clean-source
`npm run check` passed: 329/329 tests, lint, format, types and build, on the branch
from current `main` with #37; #38 remains a separate PR. The local IDE hook is
excluded from the clean copy, and HTTP tests need localhost permission.
Temporary PostgreSQL 14.20 verified defaults, enum constraints, preserved roles,
HTTP metadata/self-promotion denial and revoked browser SELECT/INSERT/UPDATE/DELETE.
Git lists no tracked ACCESS file, and both ignore checks passed. No cloud changes,
grading-account provisioning or live sign-in verification performed.

Integration update: after the authorized merge of PR #59, merged current `main`
into #41 and preserved both migration/log sections. The combined clean-source
`npm run check` passed: 338/338 tests, lint, format, types and build. No cloud
migration or account provisioning performed.

## 2026-12-23 — Group insert and shared editing (#44)

Codex merged main ce57958 locally, keeping both AI-LOG histories. PostgreSQL
rejected five values for four group_members columns. Added interests to the
INSERT used by both create and join. The earlier seeded group bypassed this
failure, so the retest used the actual group APIs (201 create, 200 join).
Two PA3 accounts signed in through Supabase Auth in separate Chrome contexts.
On migrated local PostgreSQL 18 with fixture weather, A saved 09:05, B saw
409 and A’s change, then retried with 11:40. Both reads returned 09:05–11:40
at revision 7. No cloud migration or deployment test. The configured remote
database lacked public.profiles during the initial check.
Node 22.23.2, npm 10.9.8: npm run check passed (345 tests, none skipped).

## 2026-12-23 — Read-only dashboard and trace (#39)

Tool: Codex. Changed: admin-only overview, bounded/paged trace reads, eight metric
groups, strict response projections, and the admin UI with safe identity changes.
Costs use optional backend prices; missing usage/pricing or incomplete retries
remain unknown. The monitoring reference does not enforce provider spending.
Merged current main after the authorized merges of PR #59 and PR #60; both PRs
had passed checks, real-model eval and SonarCloud before merging.
Verified: initial routes returned 404 and calculation/client modules were missing.
Corrected exact float assertions to 1e-8 ms tolerance and added a red retry-cost
case before its fix. All ten new tests pass; clean-source `npm run check` passed
348/348 tests, lint, format, types and build. The original ignored IDE hook is
excluded from that copy; HTTP tests need localhost permission.
Temporary PostgreSQL 14.20 verified real read SQL, role denial, two-page run binding,
identity projection and no event writes on reads after a synthetic workflow.
Local Chrome verified eight cards, 100+1 rows, backend validation, token/cost display,
window selection, cancellation, role changes and a 390 px layout without overflow.
Fake models, synthetic rates/clocks and test plan storage only; browser external
requests were blocked. No #39 provider calls or cloud changes. Real accounts,
pricing/reference configuration, live checks, SLO/alerts and submission remain pending.

## 2026-12-24 — PR #66 static analysis correction (#39)

- CI checks and the real-model eval passed at `80b3c46`; Sonar rejected the new
  code for possible object-to-string rendering and unhandled middleware Promises.
  Trace values now narrow to primitive strings/numbers before display; the admin
  gate awaits authentication and catches the role middleware's Promise. Also
  simplified the flagged expressions and improved loading outputs/label spacing.
- `npm run check` passed with 348/348 tests, lint, format, types and build after
  the correction. No test expectation or authorization rule changed. This does
  not establish live dashboard access or permission to merge.

## 2026-12-24 — Model-request SLO and email history (#40)

- Luật selected email. Render Free blocks SMTP ports, so the opt-in watcher runs
  in GitHub Actions every 15 minutes. SLO: >=90% successful backend model requests
  within 60 seconds over one hour, minimum five samples; retries/failures count.
  This excludes human confirmation and is not a full-plan latency claim.
- Added TLS-only, non-debug SMTP delivery, transactional bucket/cooldown claims,
  backend-only check/alert tables, strict admin-only history and dashboard states.
  Intentional tests are labelled and never forge planner events or overwrite
  measured checks. No raw SMTP errors, addresses or credentials enter logs/API.
- Red evidence: missing watcher module, missing history route/client/CLI, then a
  malformed event time incorrectly ignored. Implemented without weakening rules;
  fixture capture/error types were corrected separately. `npm run check` passed
  357/357 tests, lint/format/types/build; no real model/email calls in tests.
- Disposable PostgreSQL 14.20 applied both log/SLO migrations, verified one send
  across concurrent checks, one-hour cooldown, two timestamp-matched synthetic
  normal/test records, RLS privilege denial and admin 200/member 404. Chrome passed
  desktop/390 px, delivery/test labels, insufficient/stale warnings and identity
  changes; external HTTPS was blocked. These checks used a fake sender.
- Cloud migration/configuration, a real accepted email with matching timestamp,
  deployment and final submission remain pending; #40 is not complete.

## 2026-12-24 — Approved Supabase migration for main 67ca08a (#38)

- With Luật's approval, applied the missing published profile, place-activity,
  run-event and account-role migrations for `67ca08a` in one committed transaction
  at 2026-12-23 17:40:28 UTC. The private database configuration matched Supabase.
- Verified the required log columns and RLS/browser-role privilege denial on
  planner_runs, run_events and profiles. No user records or secrets were printed;
  no accounts were provisioned and no SLO migration or model calls were made.
- Existing tests were reused. Public health/version checks returned HTTP 502;
  Render control is not connected in this session, so deployment/commit and live
  trace acceptance remain unverified. #38 stays open pending that step.
- After the reported manual deploy, one bounded public check returned health 200
  (`status: ok`) and version 404. The running commit is still unverified; the
  Render deployment SHA is needed before closing #38. No tests/model calls rerun.
- Follow-up public check confirmed health 200 and version 200 at exact commit
  `67ca08a84247bb5908af9bf2e32093634b4b638d`. A single read of run_events found
  no saved run yet; live Save trace acceptance still needs the first successful
  manual/AI Save. The deployed logging code/schema now lets #48 begin collection.

## 2026-12-24 — Live Save acceptance completed (#38)

- Deployment health/version returned 200 at `67ca08a`. After Luật's manual Save,
  one read verified run `698090f4-f625-489d-a6ea-3ed30a0f706c` with 23 ordered events,
  from request_opened through plan_saved, including validator_run and
  schedule_edited. Every metric passed the closed privacy schema.
- No tests or model calls were rerun for this verification. #38 is complete;
  #48 can collect its two-mode study on the deployed website.

## 2026-12-24 — New private grading accounts (#41)

- With Luật's explicit choice to create new accounts, used the Supabase Auth
  admin API to provision four dedicated confirmed logins without sending email.
  Trusted profiles hold member/member/business/admin roles; the two members
  share a new grading group. Existing accounts were not changed.
- Four real password logins, stored roles and shared membership passed at
  2026-12-24T01:19:04.559Z. The private ACCESS.md is mode 0600, ignored and
  untracked; login emails/passwords were never printed or committed.
- Deployment profile verification hit HTTP 502. A bounded follow-up after
  waiting also returned health 502; live application-role checks remain pending.
  No repeated unit suite, model calls or fake completion evidence. #41 stays open.

## 2026-12-24 — Deployed role/account acceptance completed (#41)

- At 2026-12-24T01:26:01.109Z, health returned 200. All four new grading
  password logins and deployed profile requests passed (200); the admin gate
  returned 200 for admin and 404 for both members/business. Each member's
  deployed group response contained the same dedicated two-member group.
- ACCESS.md remains private, mode 0600, ignored and untracked; no login emails,
  passwords or tokens were printed. No unit suite or model call was rerun.
  #41 is complete; business posting behavior remains separate #46 work.

## 2026-12-24 — PR #67 static analysis correction (#40)

- Sonar blocked the SMTP address regex for super-linear backtracking and flagged
  dependency lifecycle execution in the scheduled job. Replaced the address check
  with bounded plain-address parsing and linear checks; the watcher installs with
  lifecycle scripts disabled. Simplified the SLO status expression without changing
  thresholds or delivery behavior.
- A focused regression first failed because ambiguous/oversized addresses were
  accepted. The added check protects configuration before a transport is created;
  no test expectation, validator rule or privacy boundary was weakened.
- `npm run check` passed with 358/358 tests, lint, format, types and build after
  the fixes. Only one full local check was run before this PR update.

## 2026-12-24 — Opt-in companion discovery (#47)

- Added authenticated consent/preferences, 12-person discovery, explicit AI scoring,
  mutual block and reporter-only hiding. Three new backend-only tables use RLS and
  browser privilege revocation; ordered profile locks serialize restrictions.
- Only fixed interest codes and fresh aliases enter the existing get_profile JSON
  tool boundary. Its planner schema/behavior is unchanged; no eighth tool, identity,
  public UUID, free text or private account fields reach Gemini. Scoring is bounded
  to 30 seconds, strict JSON and one in-flight request per caller; no fallback score.
  Visibility is queried again after generation, including caller withdrawal.
- The group page has a collapsed discovery section, explicit consent, saved-interest
  controls, AI button, block/report and real loading/error states. Account changes
  clear local scores, model failures preserve saved selections, and the dev proxy
  includes /companions. No provider/dependency was added.
- Red evidence: missing routes returned 404, missing client module, and malformed
  JSON returned an internal error. Added 8 meaningful HTTP/client cases; fixture
  types were corrected separately without weakening assertions. Concurrent cases
  have bounded waits so a missing route cannot leave a test running indefinitely.
- Disposable PostgreSQL 14.20 verified the migration, consent, two-way blocking,
  reporter-only hiding, duplicate requests, concurrent opposite blocks (204/404),
  private identity projection and anon/authenticated table denial with one fake
  model call. Local Chrome passed opt-in/out, explicit scoring, block/report,
  account changes, error recovery and a 390 px layout without overflow; two fake
  model calls, external HTTPS blocked. No production data or model was used.
- Companion scores are separate from itinerary runs; no planner event/group was
  fabricated. Cloud migration/deployment and a real user-triggered score remain
  pending before closing #47.
- The final parser uses bounded string framing for optional JSON fences rather
  than an overlapping-whitespace regex, preventing another SMTP-style Sonar
  backtracking finding. The serialized-provider case also exercises fenced JSON.
- Final `npm run check` passed: 366/366 tests, lint, format, types and build.
  Eight cases are new for #47; no real model call or cloud data change was made.

## 2026-12-24 — Session-scoped profile tool contract

- CI on PR #56 and #61 exposed seven `get_profile` calls per eval run with `{}`
  where the published eval expects a `member` string. The resulting structure
  rates were 25/32 (78.1%) and 24/31 (77.4%), below the 80% gate; both PRs stayed
  unmerged. No eval data, validator or recorded call count was changed.
- With Văn's approval, changed the actual tool call to
  `get_profile({ member: 'self' })`. The fixed marker cannot select a person or
  group; the tool continues to read the verified backend session. Tests first
  failed 4/41 focused cases; after the code change 41/41 passed. A fake-model
  run was scored by the published eval with every logged tool call structurally
  valid and the recorded call count matching the log.
- Node 22.23.2 and npm 10.9.8: `npm run check` passed 359/359 tests, lint,
  format, types and build. PR #69 CI checks and SonarCloud passed. The published
  eval scored 21/21 calls valid (100%), then 28/28 on one bounded rerun; both
  runs had zero plan violations. All seven travel requests ended on HTTP 429 in
  each run, so the independent model-contribution gate failed at 0/7. The rerun
  still had some successful model calls (41,378 input tokens) before the errors.
  The PR stays Draft; no further provider calls were made.
- The 429s point to the daily quota, not the per-minute one: the client retries a
  per-minute 429 up to ten times but stops at once on a `PerDay` one, and most
  requests stopped after a single attempt. The report does not store the quota id,
  so this is inferred. Daily quotas reset at midnight Pacific time.
- Văn then replaced the repository's `GEMINI_API_KEY` CI secret and authorized a
  new run. The key's Google project was not checked here; the deployment's own
  key was not touched.

## 2026-12-24 — Shared editing on the profile contract fix (#44)

- Merged main `2806682` (PR #69) into the #44 branch without conflicts. The earlier
  eval on this PR failed the structure score on `get_profile` calls without
  `member`, which that PR fixes. All seven requests in that run also ended on HTTP
  429 (0/7 model plans). No eval data or validator was changed here.
- Read the shared-edit store, service and web editor again; no change was needed.
- Node 22.23.2, npm 10.9.8: lint, format, types, 366/366 tests and build passed.
  The real-model eval runs in the PR.

## 2026-12-24 — Post-mortem brought up to date (#49)

- Merged main `606ac0c` (PR #69 and PR #56) into the #49 branch without conflicts.
- Two statements had gone stale: #40 is now a merged model-request SLO, not a
  proposal, and #38 recorded `validator_run` on the deployment. Reworded both; no
  deployed `run_limited` evidence was found, and the document says so.
- The previous eval on this PR failed on `get_profile` calls without `member` and
  on HTTP 429 for all seven requests. No eval data or validator was changed.

## 2026-12-24 — Stop reports on shared editing and the dashboard (#45)

- Merged main `a0a761f` (PR #69, #56 and #61) into the #45 branch without
  conflicts. Read the merged schedule view: shared editing (#44) and stop reports
  both stay in place.
- Review found that the admin trace (#39) had no case for `problem_reported` and
  showed a report as "Mở form · Thủ công". It now shows the problem kind and place
  ID, never the note. No automated test covers this label.
- Node 22.23.2, npm 10.9.8: lint, format, types, 368/368 tests and build passed.
  The merged screens were not opened in a browser again, and
  `20261223020000_problem_reports.sql` has not been applied to the cloud database.

## 2026-12-24 — Posts on the merged #44, #45 and #49 work (#46)

- Merged main `785d6fa` (PR #69, #56, #61 and #62) into the #46 branch without
  conflicts. Backend wiring keeps the planner, stop reports, dashboard and posts.
- Read the posts store, routes, page and migration again; no change was needed.
- The first check failed 1/371: the seven-tool comparison test still called
  `get_profile` with `{}`, which the contract from PR #69 refuses. The test now sends
  `{ member: 'self' }`; its assertions are unchanged.
- Node 22.23.2, npm 10.9.8: lint, format, types, 371/371 tests and build then
  passed. The merged screens were not opened in a browser again, and
  `20261223030000_posts.sql` has not
  been applied to the cloud database.

## 2026-12-24 — Shared edits in the run trace (#44)

- Tool: Claude Code. Ran main `c0e570c` locally with all nine migrations on a
  disposable PostgreSQL 18, synthetic accounts and a fake local sign-in: 31 API
  checks plus browser flows for #44, #45 and #46 passed. No Supabase, model or
  deployment was used.
- Found there: a shared edit returned 200 but wrote no `validator_run` or
  `schedule_edited`, although the run-event contract lists every successful edit.
- Changed: `PUT /:id/shared` now records both in the schedule's original run. A run
  was writable only by its creator, so a one-line emit would have returned 404 to
  other members; the group check is relaxed only for a saved plan the caller may
  already open. Reusing another member's run elsewhere is still 404.
- Verified: the new HTTP test failed before the change (no events) and passed after.
  Node 22.23.2, npm 10.9.8: lint, format, types, 372/372 tests and build passed.

## 2026-12-24 — Problem-report and post migrations on Supabase (#45, #46)

- Tool: Claude Code, approved by Nghi Văn. Applied `20261223020000_problem_reports.sql`
  and `20261223030000_posts.sql` unchanged from main `1dc408b` in one transaction,
  committed at 2026-12-24 04:22:58 UTC.
- Not used: `supabase db push`. The cloud migration history lists only the first two
  files because later ones were applied directly, so a push would have tried to run
  existing migrations again. The history was not changed.
- Verified before and after commit: four new tables with RLS, no browser-role access,
  and `problem_reported` accepted by `run_events`. No user records were read. The web
  still ran `327522e`; the features were not tried on the deployment.

## 2026-12-24 — Numeric order in the admin trace (#39)

- Tool: Claude Code. While reviewing main, found that `ORDER BY id` in the dashboard
  reader sorted by the `id::text` output column. Luật had recorded the same bug and a
  local fix in #51, but it was not on GitHub, so this is a separate fix.
- Reproduced with the real reader on a disposable PostgreSQL 18, events 995–1006 and
  pages of five: events 995–999 were missing. After ordering by `run_events.id`, all
  twelve came back in order, both paged and in the metrics window.
- The new unit test failed before the change and passed after. It checks the SQL text
  only; CI has no PostgreSQL. Not deployed.

## 2026-12-24 — Companions on the merged main (#47)

- The earlier PR #68 eval (run 51492355306) met HTTP 429 in all 7 requests: 0 model
  plans, and 7/21 fallback calls lacked the `get_profile` `member` argument. PR #69
  fixed that argument on main. No evaluator, data or validator was changed here.
- Tool: Claude Code. Merged main `1dc408b` and kept both sides of the four conflicts
  (posts and companions wiring, dev proxy, this log).
- Found after the merge, with no Git conflict: scoring still called
  `get_profile({})`, which the new contract refuses. Only 5/8 companion tests passed
  (1 failed, 2 cancelled); with `{ member: 'self' }` 8/8 passed. Tests are unchanged.
- Node 22.23.2, npm 10.9.8: lint, format, types, 380/380 tests and build passed. The
  merged screens were not opened in a browser again, and
  `20261224010000_companions.sql` has not been applied to the cloud database.

## 2026-12-24 — Interface and usability refresh (#51)

- Tool: Claude Code, asked by Luật. Frontend only: no API, confirmation step, validator
  or test changed. Added one dependency, the self-hosted font Be Vietnam Pro.
- Places: search by name with or without accents (in the browser, never sent to the API),
  filters apply on change, 24 places at a time, back returns to the same scroll position.
- Groups: the group, its shared schedules and a planning button come before the account
  profile. Planner: two clear starting choices; optional AI filters are folded; a phone
  opens the AI form first instead of the map. Phones get a bottom navigation bar.
- Corrected: the first draft left a large gap in the group card on phones, lost the
  active-tab mark on hover and repeated the first three places in the header photos.
- Verified: Node 22.23.2, lint, format, types, 380/380 tests and build. Local Chrome at
  1366 and 390 px passed 30 checks on synthetic sign-in, group and plan responses. No
  Supabase, model or deployment was used; the observability page was not opened.

## 2026-12-24 — Live dashboard acceptance and numeric trace order (#39)

- Luật supplied deployment screenshots at version 327522e showing admin-only
  dashboard access, all eight metric cards, separate trace rows, successful
  backend Save validation and the intentional email alert already received.
  The 6-hour window starts at 03:53 ICT; the saved manual run ended at 01:02,
  outside that window. Zero aggregates in this view do not show a lost Save.
- The trace was visibly out of sequence. Read-only inspection of the existing
  23-event run found no duplicate event groups. PostgreSQL ORDER BY id resolved
  the projected id::text alias, producing 1,10,...,19,2,... and breaking cursor
  completeness. Qualified both event queries with the stored numeric column;
  response IDs, authorization and cursor contracts remain unchanged.
- The actual SQL adapter failed numeric-order and cursor-completeness assertions
  before the fix, and passed both afterward against those same 23 stored events
  in READ ONLY transactions. Dashboard event ordering also passed afterward.
  No cloud data was changed. Existing observability HTTP tests passed 7/7 and
  source/contract formatting passed. No real model call or full-suite rerun.
- Fix is local on pa5/39-trace-order; not pushed, merged or deployed. The issue
  remains Testing pending deployment, 24-hour metric evidence and usage/pricing
  acceptance. Existing SLO workflow history showed only the intentional dispatch;
  periodic execution has not yet been established by the screenshot/history check.
- Follow-up deployment screenshots at 09:59 ICT verify the 24-hour window:
  1 saved plan (0.04/hour), p50/p90 872.77 seconds from one manual sample,
  125 violations across 9 blocked/11 total validator invocations, and zero model
  calls, tool samples, model repair rounds or limit events. The zero model cost
  describes this no-call window; it does not verify pricing or Gemini latency.
  Populated dashboard acceptance is now evidenced. Numeric trace deployment and
  real model usage/pricing acceptance remain pending; no additional run was made.
- Release preparation: one subsequent `npm run check` passed all 358/358 tests,
  lint, format, types and build on this branch (which excludes unmerged #47).
  Vite reported its existing large-chunk warning; the build succeeded. No real
  model call, code push or CI rerun was made while quota is on hold.
- Verified Google's current Standard pricing for gemini-3.5-flash-lite:
  USD 0.30/million input and USD 2.50/million output/thinking tokens. Prepared
  these paid-tier-equivalent monitoring values in the existing contract/report;
  the runtime comparison amount remains unselected. No billing or Render setting
  was changed, and no call or test was needed for this documentation update.
- The owner selected USD 0.10 as the dashboard comparison reference. The prepared
  input/output rates and reference remain unapplied on Render; billing is unchanged.
- Later on 24 December: PR #71 (Nghi Văn) merged the same query fix with an automated
  test, so PR #72 was closed as a duplicate. Only its documents were kept, here.

## 2026-12-24 — Companion migration and final document check (#47, #51)

- Tool: Claude Code, for Nghi Văn. Applied `20261224010000_companions.sql` unchanged from
  main `adb61da` in one transaction, committed at 2026-12-24 04:49:16 UTC. Three new
  tables have RLS and no browser-role access. All ten migrations are now on Supabase.
- Verified: main `efe85a3`, after the interface refresh, on a disposable PostgreSQL 18
  with synthetic accounts. API checks for #39, #44, #45, #46 and #47 passed. In the browser,
  a stale edit was refused, reviewed and merged, and a stop report was sent; the posts
  page was viewed at 375 px. No model was called.
- Rejected: Claude Code's scenario script first reported the shared-edit trace as wrong.
  It compared JSON text, and PostgreSQL returns `jsonb` keys in its own order. The events
  were correct; the script now compares fields.
- Changed: PA5.md describes #44, #45 and #46 and summarises the post-mortem. Signed-in checks on the deployment remain pending.

## 2026-12-24 — Approved real SLO email and deployed history (#40)

- With explicit approval, merged PR #67 as `327522e`, applied the SLO migration
  and verified RLS/browser denial, configured private GitHub Secrets and enabled
  the 15-minute watcher. Gmail display-group spaces were removed privately from
  the app password; no address, credential or raw SMTP error was printed.
- Dispatched exactly one intentional test: Actions run 51484999161.
  Gmail's relay accepted it; alert `8cca9a87-b8e6-4fa0-858b-e89b830426a3`
  has sentAt `2026-12-24T01:44:00.339Z`, exactly matching alert_fired.
  This is explicitly synthetic threshold verification, not a measured outage;
  no planner events were fabricated and no model calls were made.
- Render health/version returned 200 at `327522e`; the deployed admin history
  returned 200, passed the strict schema and showed the same sent/test record.
  User inbox confirmation is still pending before closing #40.
- Luật confirmed the labelled email arrived in Inbox with the same alert ID.
  #40 acceptance is complete. No second intentional email was dispatched.

## 2026-12-24 — Deployment, rollback and restoration (#37)

- Luật operated Render; Claude Code read the public site after each step. `/version`
  returned `efe85a3`, then `327522e` after the rollback, then `efe85a3` again, each
  with health 200. Times and full commits are in PA5.md. On the rolled-back version
  Luật signed in and opened a saved schedule.
- Corrected: the first check after the redeploy still returned `327522e`; GitHub showed
  that deployment in progress, so it was not recorded until the commit changed. One
  polling loop was also wrong: it added a query parameter, which `/version` refuses.
- Before deploying, read-only transactions showed that the problem-report, post and
  companion migrations were already on the deployment database. Columns, constraints,
  indexes, RLS and browser-role denial match the files. Who applied them is not
  recorded here; the earlier "not applied" notes were true when written.
- The live JavaScript files contain none of the five backend secrets compared.
- Not verified: signed-in posts, companions and dashboard on `efe85a3`, the runtime
  model prices, and any scheduled SLO run.

## 2026-12-24 - PA5 #48 live study attempts

- Recorded four saved partial attempts in `docs/study/runs.json` using the
  deployed web app. No complete AI/manual pair exists yet, so no comparison
  result is claimed.
- The s02 manual attempt was saved with one stop and therefore does not meet
  its three-stop requirement; it must not be counted as a valid result.
- The s05 AI attempt was not saved. The AI repair limit was reached and the
  resulting draft still violated validation: first an outdoor-weather forecast
  was unavailable, then a stop was scheduled at 17:40 for a place closing at
  17:30. The failed run id is recorded here for traceability only.
- A replacement s05 manual attempt (`a9b9d3e0-1095-4ac6-8abb-21eb6a2ce189`)
  was abandoned before Save because the initially selected places were not
  suitable for the late-evening window and the late-food picker remained
  disabled. It is not included as a saved result.
- The same draft was later reused for s01 after changing the request fields and
  selecting three valid stops. It passed the schedule/cost check and was saved
  and shared; `a9b9d3e0-1095-4ac6-8abb-21eb6a2ce189` is now the valid s01 manual run.
- Reran s02 manually in a new draft (`fa14caaf-1c43-4460-8a30-f9dc287529bd`)
  with three stops, the requested 2026-12-25 13:00–21:00 window and p017 start.
  The schedule/cost check passed and it was saved/shared. The earlier one-stop
  s02 run remains invalid and is replaced in `runs.json`.
- Started s03 manual draft `7448021d-1102-418d-996b-724e293a3da2` and set the
  requested date/window/start. The initial museum stop could not fit the 08:00–12:00
  window because it opens at 09:00; this draft was not saved or counted.

## 2026-12-24 — PA5 self-assessment and open evidence (#51)

- Tool: Claude Code. Wrote the PA5 self-assessment from the merged code, the public site,
  GitHub and one read-only query of the deployed run log.
- Rejected: claiming points for the agent/manual study before it is measured, and producing
  its manual runs with a script. The study needs a person using the public site.
- Found: the public site answered 502 at 12:49 and 12:58 and worked again at 13:17 (UTC+7);
  the cause is unknown. The deployed log holds no AI run, and no scheduled SLO check has run.

## 2026-12-24 — Test-account credential exposure during study preparation

Tool: Codex. Incident: a diagnostic intended to project account labels and roles
misidentified the final ACCESS.md column and printed four test-account passwords
in tool output. No values are repeated here. Stopped that diagnostic, notified the
owner and obtained authorization to rotate all four passwords and update the
private access file. Rotated all four, updated ACCESS.md and the existing private
provisioning state, and verified each old password is rejected and each new
password works. Revoked refresh sessions globally for each account; existing
access tokens expire normally. ACCESS.md remains mode 0600 and untracked.

## 2026-12-24 — Automated agent/manual comparison (#48)

- Tools: Codex ran the script on the deployed site at `cd929ab`; Claude Code checked the data and
  wrote [the comparison](docs/manual-vs-agent.md). 25 runs, 20 saved plans, ten pairs.
- Changed: the CSV and report were briefly relabelled as operated by a person. The raw
  `automated_UI` field, script errors, manual runs of 8 to 11 s and gaps of about 3 s between runs
  contradicted that, so the label was restored before anything was committed.
- Rejected: presenting the script's manual time as a person's time. The median ratio 2.61 is
  reported only against a scripted baseline.
- Wrong agent output, caught by the log: s05 still broke opening hours at the repair limit; s02 and
  s09 returned valid plans with too few stops; s07's proposal was refused with 502.
- Model in production: `gemini-3.5-flash-lite`. One saved plan cost USD 0.014 to 0.025, median
  0.016, from logged tokens at standard paid prices.

## 2026-12-24 — Dashboard cost could never appear (#39, #51)

- Tool: Claude Code. Found when Luật opened the deployed dashboard after the final deployment: the
  cost card said "Chưa đủ dữ liệu" with 54 unpriced calls. No prices were configured, but setting
  them would not have helped.
- Wrong assistant output: the estimate required a thinking-token count. Every real `model_call` in
  the log has `thinkingTokens: null`, so no real call could be priced. The synthetic test always
  supplied that count and passed. One retried call also hid the cost of all the others.
- Changed: an absent thinking count is priced as zero, and the total covers the priced calls with
  the number left out shown beside it. The new test fails on the old code and passes now.
- Checked on the captured log: 47 of 48 calls priced, USD 0.244.

## 2026-12-24 — Travel companions on the deployment (#47)

- Tool: Claude Code, with Luật's approval to create accounts on the deployment.
- Luật believed this part was already checked. A count in the database showed no block and no report, so
  it was tested before the claim was raised.
- Verified by an automated browser test at `5abedba`: opt-in, one real AI score, block and report. The
  three temporary accounts were deleted and the row counts returned to their earlier values.

## 2026-12-29 — The saved schedule says whose item it is (#102, Nghi Văn)

**Grouping function, its tests and the saved view · Claude Code**

- Changed: equal items of a stop share one line, such as "Vé người lớn × 3"; opening it lists the
  quantity of each member. An item only one member has shows that member on the same line.
- Verified: new tests compare the quantity of every member and item before and after grouping. A
  temporary page with synthetic data was read in a browser, also at 390 px wide. Not yet
  checked signed in or on the deployment.

## 2026-12-30 — 2027 public holidays reach the travel agent (#96)

- Changed: `get_weather` includes the official 2027 Vietnam holiday dates for the queried day
  in both class/file and live weather paths. The agent is told to use those dates as context
  without assuming a place is closed.
- Verified: holiday/date filtering and a model-turn handoff test pass; `npm run check` passed
  (protected files, lint, format, typecheck, 438 tests and build). Environment used Node 24.12.0 /
  npm 11.6.2; repository-pinned Node 22.23.2 / npm 10.9.8 were unavailable.

## 2026-12-30 — Calendar weather and holidays (#105)

- Changed: added the public `GET /weather?date=YYYY-MM-DD` contract, strict query/error handling,
  frontend validation, and a shared calendar banner showing maximum rain probability and holiday names.
- Verified: `npm run check` passes (protected files, lint, format, typecheck, 442 tests and build).

## 2026-12-31 - Compact candidate review cards (#103)

- Changed: split the desktop planner board 40/60 between map and review panel, made the candidate
  list two columns on desktop, and placed each card's image beside its details with actions below.
- Verified: `npm run check` passes (protected files, lint, format, typecheck, 442 tests and build).

## 2026-12-30 — Canonical Git identities (#99)

- Changed: added the root `.mailmap` to merge the three contributors' alternate names and emails,
  including the approved Nghi Văn Gmail alias, without rewriting history.
- Verified: `git shortlog -sn --all` now reports exactly three canonical names.

## 2026-12-31 - Viewport-based planner margins

- Changed: made the desktop planner frame use 90vw (5% side margins at 1366px) and 80vw (10%
  side margins at 1920px), while leaving mobile layout behavior unchanged.
- Verified: `npm run check` passes (protected files, lint, format, typecheck, 442 tests and build).

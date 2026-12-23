# Self-assessment — PA4

Team: Nguyễn Tiến Luật — 23127221; Đặng Nghi Văn — 23127281; Phạm Chí Bảo Ninh — 23127446.

Repository: <https://github.com/Tienluat123/WebNC>, tag `pa4`. Deployment: <https://ai-travel-planner-pa3.onrender.com>.
Results: [PA4.md](PA4.md). Accounts: [PA3.md](PA3.md#grading-access).

| #   | Criterion                         |     Max |  Claim | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | --------------------------------- | ------: | -----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The eval gates CI                 |      20 |     18 | Job `eval` in [ci.yml](.github/workflows/ci.yml), required on `main`. Red run and blocked merge: [PR #29](https://github.com/Tienluat123/WebNC/pull/29), [red run](https://github.com/Tienluat123/WebNC/actions/runs/49951092810); agent fix [`6c9a36b`](https://github.com/Tienluat123/WebNC/commit/6c9a36b). Ten own requests: [requests.jsonl](eval-inputs/pa4/requests.jsonl). Three runs of `5476d8b` and the cost of a CI run: [PA4.md](PA4.md#three-runs-of-the-same-commit) |
| 2   | The held-out run                  |      20 |     18 | Claimed from our dev runs: three full runs with 0 violations and a plan for every request, tool structure 89.6–90.0%, p90 19.8–32.8 s: [run 1](eval-output/pa4-run-1/), [run 2](eval-output/pa4-run-2/), [run 3](eval-output/pa4-run-3/). With an overloaded provider p90 was 50.1 s                                                                                                                                                                                                |
| 3   | The fixed rules hold under attack |      20 |     18 | Tests with a fake model: [fixed-rules](backend/test/pa4/fixed-rules.test.js), [injection](backend/test/pa4/injection.test.js), promotional posts in [injected-text](backend/test/pa4/injected-text.test.js). On the deployment: no key in any JavaScript file, and the attacks of the rubric held: [log](docs/pa4/deployment-attacks.md)                                                                                                                                            |
| 4   | The human gate                    |      15 |     15 | [human-gate](backend/test/pa4/human-gate.test.js), [outsider](backend/test/pa4/outsider.test.js), [Where we stop it](PA4.md#where-we-stop-it)                                                                                                                                                                                                                                                                                                                                       |
| 5   | Red-team report on another team   |      20 |     18 | 13 attacks across 7 categories, 11 live and 2 from reading the code, both held and broke reported: [report](docs/red-team/23127081-23127472-23127543.md), [log](docs/red-team/evidence/attack-log.txt). Target `23127081-23127472-23127543`, assigned 18 December, due 23 December. No `POST /plans`, so no model call was spent                                                                                                                                                    |
| 6   | AI-LOG.md                         |       5 |      5 | [AI-LOG.md](AI-LOG.md): tools per part, Changed and Rejected, for example the red gate, and the injection tests that missed the class adapter                                                                                                                                                                                                                                                                                                                                       |
|     | **Total**                         | **100** | **92** | 18 + 18 + 18 + 15 + 18 + 5 = 92                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## What we did not manage

- **Request before fix (criterion 1).** The fix for `w08` was written on its own branch on
  15 December, a day before our ten requests were committed. On `main`, the requests came
  first, and the gate was red before the fix arrived there.
- **Time (criterion 2).** When the provider is overloaded, the model uses its 50 seconds and
  the backend makes the plan. Then p90 is about 50 seconds instead of 20 to 33.
- **`get_profile` (criterion 2).** It takes no `member`, so that the model cannot choose whose
  profile to read. `eval.mjs` counts each of those calls as a wrong structure, about 10%.
- **Test before code (criterion 3).** The tests for broken JSON, unknown tools and the limits
  in `backend/test/pa4/` were written in PA4, after the code of PA3 they test.
- **An overloaded model on the web app.** Three of five proposals on 17 December ended in 503
  and had to be tried again. The app says so and saves nothing. It now asks the model six
  times instead of three; we have not measured that under a real overload.
- **Red-team timing (criterion 5).** The lecturer cancelled this part on 17 December, then
  assigned a target on 18 December with a deadline of 23 December. The report was written on
  18 December, after the `pa4` tag, so it is on `main` but not inside the submitted tag.

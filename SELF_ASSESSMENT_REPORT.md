# Self-assessment — PA3

Team: Nguyễn Tiến Luật — 23127221; Đặng Nghi Văn — 23127281; Phạm Chí Bảo Ninh — 23127446.

Repository: <https://github.com/Tienluat123/WebNC>, tag `pa3`. Deployment: <https://ai-travel-planner-pa3.onrender.com>.
Accounts, data version and recording: [PA3.md](PA3.md).
Total claimed: **88**. ZIP: `23127221-23127281-23127446_88.zip`.

| #   | Criterion                            |     Max |  Claim | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ------------------------------------ | ------: | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Search and groups, on the deployment |      20 |     18 | Filters by type, district, weekday/time with every opening period, and price: [places-open-at](backend/test/contract/places-open-at.test.js), [places](backend/test/contract/places.test.js); detail with menu: [place-detail](backend/test/contract/place-detail.test.js). Groups, invite and own cap only (403 otherwise): [groups.test.js](backend/test/contract/groups.test.js), [contract](docs/contract/groups.md). Checked on the deployment on 2026-12-15 ([AI-LOG](AI-LOG.md)) |
| 2   | The agent, through the seven tools   |      25 |     22 | [Agent loop](backend/src/agent/index.js), [tools](backend/src/tools/); fake-model tests for two repair rounds, twelve calls and 90 seconds: [agent.test.js](backend/test/pa3/agent.test.js); money in plain code: [cost.test.js](backend/test/pa3/cost.test.js); model and cost arithmetic: [PA3.md](PA3.md#agent-command-and-artifacts). A real proposal on the deployment returned 10 places on 2026-12-15                                                                            |
| 3   | The two confirmations                |      15 |     14 | Remove, pin and confirm: [plans-candidates](backend/test/contract/plans-candidates.test.js); private review, and concurrent Saves share one plan: [plans-save](backend/test/contract/plans-save.test.js). On the deployment a second member got 404 before Save, and three Saves shared one schedule                                                                                                                                                                                    |
| 4   | The validator in the backend         |      20 |     19 | Five rules in [validator/](backend/src/validator/), one test file per rule in [test/validator/](backend/test/validator/), both added in [`858f88d`](https://github.com/Tienluat123/WebNC/commit/858f88d); run again at Save, including edited schedules. An invented place returns 422 naming `existence`: [`b082466`](https://github.com/Tienluat123/WebNC/commit/b082466)                                                                                                             |
| 5   | The agent command and a first eval   |      10 |      8 | `npm run agent` ([README](README.md)); committed run on all 12 dev-set requests with its original report: [dev-set-2026-12-14](eval-output/dev-set-2026-12-14/). The result is FAIL: 7 plans with empty days, 0 over a cap, 89.9% tool structure, p90 14.6 s                                                                                                                                                                                                                            |
| 6   | Tests first, one part per commit     |       5 |      3 | Validator rules and their tests share [`858f88d`](https://github.com/Tienluat123/WebNC/commit/858f88d); the agent and its limit tests share [`1f246ec`](https://github.com/Tienluat123/WebNC/commit/1f246ec). Both commits also contain other parts. [Green CI](https://github.com/Tienluat123/WebNC/actions/runs/49466641741)                                                                                                                                                          |
| 7   | AI-LOG.md                            |       5 |      4 | [AI-LOG.md](AI-LOG.md): tool, Changed, Rejected, incidents and what was verified                                                                                                                                                                                                                                                                                                                                                                                                        |
|     | **Total**                            | **100** | **88** | 18 + 22 + 14 + 19 + 8 + 3 + 4 = 88                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## What we did not manage

- **Eval bar (criterion 5).** The committed run fails the evaluator: seven of twelve
  plans have an empty day. Scheduling was changed afterwards (`ea7b121`); later runs
  are described in AI-LOG but not committed, so we claim only the committed result.
- **Multi-day trips.** The request form takes one date. More days are added in the
  schedule step, and the twelve tool calls cover the whole trip, so longer trips get
  few stops per day. Both two-day dev-set requests (d04, d10) are among the seven
  failures.
- **AI availability.** On the morning of 2026-12-15 the deployed AI returned 503; it
  answered again after the Render configuration was updated. It depends on the
  provider's quota, and the manual flow stays available when the model is not.
- **Deployment checks.** The 422 for an invented place is covered by a contract test
  but was not re-sent to the deployment after the fix. The rain rule is proven with
  fixed weather data only.
- **Commit history (criterion 6).** Several early commits mix parts. We did not
  split or rebuild the history.

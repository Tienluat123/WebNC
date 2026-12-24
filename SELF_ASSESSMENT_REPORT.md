# Self-assessment — PA5

Team: Nguyễn Tiến Luật — 23127221; Đặng Nghi Văn — 23127281; Phạm Chí Bảo Ninh — 23127446.

Repository: <https://github.com/Tienluat123/WebNC>, tag `pa5` (not created yet).
Deployment: <https://ai-travel-planner-pa3.onrender.com>. Results: [PA5.md](PA5.md).
The four grading accounts are in `ACCESS.md`, which is only in the ZIP.
The PA4 self-assessment is in the [`pa4` tag](https://github.com/Tienluat123/WebNC/blob/pa4/SELF_ASSESSMENT_REPORT.md).

**Draft, 24 December 2026.** Claims cover only what has evidence now. The study (#48) is
claimed at 0 until it has results.

| #   | Criterion                  |     Max |  Claim | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | -------------------------- | ------: | -----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The public site runs `pa5` |      10 |      7 | `/version` and the footer show the running commit; a [rollback and restoration](PA5.md#rollback-exercise--24-december-2026) were done; four grading accounts signed in. Missing: the final tagged deployment and the video                                                                                                                                                                                                                                                                                                       |
| 2   | The rest of the brief      |      25 |     21 | Nothing was cut ([#36](https://github.com/Tienluat123/WebNC/issues/36)). HTTP tests: [profile](backend/test/contract/profile.test.js), [your places and reviews](backend/test/contract/place-activity.test.js), [editing together](backend/test/contract/plans-edit-together.test.js), [stop reports](backend/test/contract/problem-reports.test.js), [posts](backend/test/contract/posts.test.js), [companions](backend/test/contract/companions.test.js). All are deployed; signed-in use of #44 to #47 there is not confirmed |
| 3   | Logs, metrics, traces      |      20 |     15 | [Dashboard and trace](PA5.md#observability--delivered-39-release-follow-ups-in-51), 23 ordered events of a real manual Save, [SLO and one real email](PA5.md#slo-and-alert), marked as an intentional test. No AI run is in the deployed log yet, and no scheduled SLO check has run                                                                                                                                                                                                                                             |
| 4   | Agent against manual mode  |      15 |      0 | Not done yet: [#48](https://github.com/Tienluat123/WebNC/issues/48)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 5   | Post-mortem                |      20 |     18 | [The over-cap plan of 17 December](docs/postmortem/2026-12-17-limited-draft-over-cap.md): evidence for each timeline entry, root cause, fix, and a finished follow-up that changed detection                                                                                                                                                                                                                                                                                                                                     |
| 6   | AI-LOG.md and submission   |      10 |      7 | [AI-LOG.md](AI-LOG.md): tools, Changed and Rejected, and wrong assistant output with how it was found. Missing: the real cost of one plan, the tag and the ZIP                                                                                                                                                                                                                                                                                                                                                                   |
|     | **Total**                  | **100** | **68** | 7 + 21 + 15 + 0 + 18 + 7 = 68                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## What we did not manage

- **Agent against manual mode (criterion 4).** No comparison has been measured. We do not
  know whether the agent takes at most half the manual time.
- **The real cost of a plan (criteria 3 and 6).** The deployed log has no AI run, so there is
  no token count to calculate from. The prices prepared for the dashboard have not been
  confirmed on Render.
- **The alert schedule (criterion 3).** The watcher should run every 15 minutes, but by 13:17 on
  24 December GitHub listed only our manual test. The alert has not been shown to work on its own.
- **Use on the deployment (criterion 2).** Shared editing, stop reports, posts and companions
  passed HTTP tests and local checks with synthetic accounts. We have not confirmed them
  signed in on the public site.
- **Stability of the free host (criterion 1).** On 24 December the site answered 502 at 12:49
  and 12:58 and worked again at 13:17. We have not found the cause.
- **Detection (criterion 5).** The SLO alert would not have caught the over-cap plan of the
  post-mortem. CI did, before any user saw it.

# PA3 self-assessment — draft

This is an evidence inventory, not a final submission score. No total is claimed
until deployment, account access and official re-scoring evidence are available.
The final ZIP filename must use the final evidence-backed total, not 100 by default.

| Criterion                       | Maximum | Current evidence                                                                                                                                                                                                                   | Remaining verification                                            |
| ------------------------------- | ------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Search and groups on deployment |      20 | Public Render search/detail checks; four demo browser logins; shared group, different self-caps and direct cross-member cap 403; HTTP contract tests                                                                               | chosen-time/weekday and remaining search scenarios                |
| Real seven-tool agent           |      25 | Real Gemini runs; candidate member scoring/frame; code cost; shared tool/repair/time ceilings; token/cost reports                                                                                                                  | Repeat on the public deployment and verify key availability/quota |
| Two confirmations               |      15 | Scored candidate review, remove/pin, explicit confirmation, editable cost review/Save; private/limited previews; local PostgreSQL browser checks                                                                                   | Second-member access and repeated Save on the deployment          |
| Backend validator               |      20 | Existing five-rule implementation/tests retained; Save revalidation; checked live/file weather; ticket normalization                                                                                                               | Direct invalid schedules and live forecast scenario on deployment |
| CLI and first eval              |      10 | `npm run agent` in the travel-eval format; committed dev-set run (12 requests, 2026-12-15) with the original eval.mjs report: PASS, 0 violations, 0 over cap, 89.6% structure, p90 11.9 s; the earlier FAIL run is kept as history | Re-score the committed files once more from a fresh clone         |
| Tests and commits               |       5 | Real feature commits and offline fake-model/HTTP tests; no validator-rule relaxation or reconstructed history                                                                                                                      | Final CI URL and offline check timing evidence                    |
| AI-LOG                          |       5 | Root log records actual changes, failures, source attribution and verification                                                                                                                                                     | Final deployment/evaluator/submission results                     |

**Final claimed total: pending.** The rubric's severe penalties and evidence rules
must be applied when assigning the final total. In particular, local fixtures
are not evidence that deployment checks passed, and backend-valid plans are not
an original class-evaluator report; the dev-set eval.mjs report is in PA3.md.

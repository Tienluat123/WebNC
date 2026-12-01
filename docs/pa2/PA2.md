# PA2 — Harness and quality gate

Repository: <https://github.com/Tienluat123/WebNC>

Team: Nguyễn Tiến Luật — 23127221; Đặng Nghi Văn — 23127281; Phạm Chí Bảo Ninh — 23127446.

Status (2026-11-26): repository reviewed against the supplied rubric. Endpoint `GET /places`, its
contract, HTTP contract tests, required CI and branch protection are in place.
The format red/green demonstration ran on PR #1. The contract-break demonstration
ran on [PR #2](https://github.com/Tienluat123/WebNC/pull/2): required CI failed on the incorrect 201 response
and passed after the implementation returned 200 again. Claimed total: **95 / 100**, explained in
[SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md). [File map](README.md).
The submitted revision is identified by `refs/tags/pa2`. Its
[tag CI run history](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=event%3Apush+branch%3Apa2) links to the push run for that tag;
verify that the successful run's commit matches `git rev-parse refs/tags/pa2^{commit}`.
This stable link remains valid without changing the tested source after tagging.

## Required links

| Lecturer's requirement                          | Evidence                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public repository                               | [Tienluat123/WebNC](https://github.com/Tienluat123/WebNC), public visibility verified through the GitHub API.                                                                                                                                                                                                                                                                                    |
| Protected-branch settings (screenshot accepted) | [Settings](https://github.com/Tienluat123/WebNC/settings/branches); screenshots: [main / PR requirement](evidence/main-protection-01.png), [required checks / admin enforcement](evidence/main-protection-02.png), [force pushes / deletion disabled](evidence/main-protection-03.png).                                                                                                          |
| PR blocked by a red required check              | [PR #1](https://github.com/Tienluat123/WebNC/pull/1); [red commit 868f505](https://github.com/Tienluat123/WebNC/commit/868f505b763e424efeae7cc7cfb044e4fe47fcf8); [failed run](https://github.com/Tienluat123/WebNC/actions/runs/44906808477); [screenshot showing Required failure and disabled merge](evidence/pr-1-required-check-red.png).                                                   |
| PR / commit that turned the check green         | Same PR, [fix commit 2b3c61c](https://github.com/Tienluat123/WebNC/commit/2b3c61ce7116cf8d88e892c0896cdc7f213947eb); [successful run](https://github.com/Tienluat123/WebNC/actions/runs/44907080432); [screenshot showing Required success and enabled merge](evidence/pr-1-required-check-green.png).                                                                                           |
| CI run for the submitted `pa2` tag              | [Tag CI runs](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=event%3Apush+branch%3Apa2): select the latest successful push run for `pa2` and match its head SHA to `refs/tags/pa2`. The final run is verified before ZIP creation. Earlier run [45651154508](https://github.com/Tienluat123/WebNC/actions/runs/45651154508) belongs to the superseded `39c66e5` tag target. |
| Deliberate contract break caught by CI (red)    | [PR #2](https://github.com/Tienluat123/WebNC/pull/2), [commit 0662e90](https://github.com/Tienluat123/WebNC/commit/0662e9042b45de6814a22954ec21119cd054b779), [run 45742980185](https://github.com/Tienluat123/WebNC/actions/runs/45742980185): lint, format and typecheck passed; tests failed 3/35 with `201 !== 200`. GitHub reported the PR `BLOCKED`.                                       |
| Contract restored, CI green                     | Same PR, [commit 0688637](https://github.com/Tienluat123/WebNC/commit/068863787ba73b147d11fc3f8e010cabee5800e1), [run 45743114867](https://github.com/Tienluat123/WebNC/actions/runs/45743114867): all checks passed and 35/35 tests passed. GitHub reported `CLEAN`.                                                                                                                            |

## Criteria 3–4: commands and gate behavior

Verified on 2026-11-21; rechecked on 2026-11-26.

- [README setup/checks](README.md#setup-và-checks--luật-rubric-3), [npm scripts](../../package.json), [workflow](../../.github/workflows/ci.yml): Node.js 22.23.2 / npm 10.9.8; `npm ci`, then `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`. Local and CI use the same commands.
- A new remote clone of `luat/p1-checks-ci` at `2b3c61c`, with no existing `node_modules`, passed `npm ci` and `npm run check`. The successful GitHub PR run also completed installation and all four checks.
- A separate local clone of the updated `pa2` branch at `39c66e5`, without existing dependencies, also passed `npm ci` and `npm run check` on 2026-11-26 using Node.js 22.23.2 / npm 10.9.8: all four checks passed, 35 tests passed.
- `main` requires a PR and the `checks` check from GitHub Actions, with strict up-to-date checks and admin enforcement. Required approvals are 0; force pushes and branch deletion are disabled. These saved settings were verified through the GitHub API on 2026-11-21, in addition to the screenshots.
- Red commit `868f505` removed indentation from the `name` line in `package.json`, leaving valid JSON. CI failed at `npm run format:check` with exit code 1. At that head, GitHub reported the PR merge state as `BLOCKED`.
- Fix commit `2b3c61c` restored only that indentation. CI succeeded and GitHub reported `CLEAN`. Neither tests nor validator rules were changed to make the check pass.
- The red and fix commits remain separate in PR history. No rebase, squash or force push was used for this demonstration. Remote `main` is still `fd93b682f8aaa4ce0501104f59853edecbfa69f1`, unchanged since protection was enabled.

## Criteria 5–6: contract and contract tests

- Contract: [docs/contract/endpoint.md](../contract/endpoint.md) (`GET /places`).
  The rubric lists `GET /places` as a valid choice. Its ownership rule is that the
  catalogue is public and shared: anonymous and signed-in callers receive the same
  result, and `userId` / `ownerId` / `groupId` selectors are rejected with 400.
  The endpoint has no owned resource, so there is no "another user's data" case to
  deny; the tests prove the public ownership rule instead. The HTTP test injects
  private source metadata, verifies that it is excluded for anonymous and synthetic
  caller A/B requests, and verifies 400 for other-user selectors from both callers.
  The headers are test contexts, not evidence of an authentication system. See
  [the ownership note in the contract](../contract/endpoint.md#get-places---search-the-shared-checked-catalogue).
- Tests: [backend/test/contract/places.test.js](../../backend/test/contract/places.test.js)
  and [backend/test/places.test.js](../../backend/test/places.test.js), 35 tests run by
  `npm test` in the required `checks` job.
- Deliberate CI break: commit `0662e90` changes only `backend/src/app.js` to return
  201 instead of the contracted 200. [PR #2](https://github.com/Tienluat123/WebNC/pull/2)
  [failed in CI](https://github.com/Tienluat123/WebNC/actions/runs/45742980185) with 32 passed and 3 failed tests;
  all earlier checks passed. Tests, fixtures and the contract were unchanged.
- Restoration commit `0688637` changes only the implementation back to 200.
  [The same PR's green run](https://github.com/Tienluat123/WebNC/actions/runs/45743114867) passed all four checks and
  35/35 tests. Both commits are retained in the submission history without rebase.
- Ownership is public/shared catalogue access. The tests verify that rule, including
  private metadata projection and rejection of other-user selectors, rather than
  inventing a private-place resource. Criterion 6 remains conservatively claimed
  at 12/15; the CI demonstration is now complete.

## Secrets audit

Recorded audit on 2026-11-25; 0 findings within its documented scope. Details:
[secrets-audit.md](evidence/secrets-audit.md).

## Submission packaging

- Submission branch and tag: `pa2`. The remote branch, annotated tag and ZIP
  must identify the same final commit. Confirm successful tag CI on that exact SHA.
- Both a branch and a tag are named `pa2`; always use explicit `refs/tags/pa2`
  when verifying the submission. The ZIP is built from a fresh full clone checked
  out at that tag, so it contains the tagged tree and actual Git history.
- ZIP name: `23127221-23127281-23127446_95.zip` (total matches the self-assessment).
- The ZIP contains the repository including `.git` (with tag `pa2` and full history),
  `PA2.md`, `AI-LOG.md` and `SELF_ASSESSMENT_REPORT.md` at the root. It excludes
  `node_modules`, `.env` and other ignored local files.
- Verify before upload: extract the ZIP, `git checkout --detach refs/tags/pa2`,
  compare `git rev-parse HEAD` with the final remote tag and successful CI SHA,
  then run `npm ci` and `npm run check`.
- One member submits from their `<StudentID>@student.hcmus.edu.vn` Google account.

Lecturer's note: history rebased or rebuilt after work is finished does not count as evidence for criteria 4 and 6. No evidence commit in this dossier was rebased or rebuilt.

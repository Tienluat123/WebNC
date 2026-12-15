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

## 2026-12-15 — Tests for the fixed rules (#11)

Tool: Claude Code, for the tests and for removing each check in turn.
Detected: with 230 tests passing, four checks in `backend/src/agent/index.js` could be
deleted and every test stayed green: the thirteenth tool call, the tool allow-list,
the argument schema and the confirmed-place check on a tool call. The real tools check
their arguments again, and the old tests only asserted that some error was logged.
Changed: added [fixed-rules.test.js](backend/test/pa4/fixed-rules.test.js). Its tools
check nothing and only record that they ran, so only the agent's own check can refuse.
Changed: removed the repair limit from the `while` condition. The `break` in the loop
already enforced it, so no test could fail when the condition was deleted.
Rejected: a first version of the 90-second tests did not cover the deadline check inside
`callTool`; removing that check left the new file green, so a late-tool-call test was added.
Verified: removed or loosened 16 checks and limits one at a time; the new file went red
each time, and the code was restored. `npm run check` steps passed with 250/250 tests on
Node 22.18.0 (Prettier with `--end-of-line auto`, because this Windows checkout has CRLF).

# Agent against manual mode on ten requests

On 24 December 2026 one person, Đặng Nghi Văn, saved all ten requests in both modes on the
[deployed site](https://ai-travel-planner-pa3.onrender.com). **The agent took a median of 0.40 of
the manual time, so the target of at most half is met for this person.** It was met on six
requests, missed on four, and the agent lost one, s10. An earlier set, driven by an automated
script, is reported separately below.

## Ten requests done by a person

Commit `5abedba`, 20:05 to 21:28 (UTC+7). Odd requests were done with the agent first, even ones
by hand first.

| Request | First  | Agent (s) | Manual (s) | Agent ÷ manual | Blocked, agent / manual | Repairs | Edits | Runs, agent / manual    |
| ------- | ------ | --------: | ---------: | -------------: | ----------------------: | ------: | ----: | ----------------------- |
| s01     | Agent  |      55.6 |      229.7 |           0.24 |                   0 / 4 |       0 |     1 | `60807091` / `ef27b75a` |
| s02     | Manual |      90.2 |      149.4 |           0.60 |                   0 / 3 |       0 |     1 | `d7ae623b` / `b7675468` |
| s03     | Agent  |      76.7 |      411.6 |           0.19 |                  0 / 10 |       0 |     0 | `a1c07fa0` / `e9e09c3e` |
| s04     | Manual |      56.6 |      210.6 |           0.27 |                   0 / 3 |       0 |     1 | `3bb736d3` / `11adacd8` |
| s05     | Agent  |     274.5 |      458.0 |           0.60 |                 13 / 16 |       3 |     4 | `f18cce97` / `42329249` |
| s06     | Manual |     137.5 |      209.1 |           0.66 |                  1 / 12 |       1 |     1 | `b50bfb45` / `651123cd` |
| s07     | Agent  |      67.1 |      160.8 |           0.42 |                   1 / 2 |       1 |     0 | `263855cb` / `5ce2b3b8` |
| s08     | Manual |      95.1 |      275.2 |           0.35 |                   0 / 0 |       0 |     1 | `47e0b594` / `f0eeb0f9` |
| s09     | Agent  |     121.4 |      312.2 |           0.39 |                   1 / 6 |       1 |     1 | `2457f95a` / `1fc6f097` |
| s10     | Manual |     158.7 |      155.6 |           1.02 |                   2 / 0 |       2 |     1 | `da59ab65` / `64148e0c` |

- **Where the agent lost: s10, 158.7 s against 155.6 s.** The person had the agent write the
  schedule three times. The first two plans broke the rain rule and each needed a repair round.
  The manual plan passed its first check, helped by a day that started two hours early (below).
- **Also over half: s02, s05 and s06.** In s05 the person asked for new places twice with a filter
  and the agent needed three repair rounds. In s06 the schedule was also generated a second time.
  In s02 the manual run was the quickest of all ten.
- **Two pairs did not follow the request exactly.** s05: the manual day ended at 21:30 instead of
  22:30, and the saved agent plan used the café filter. s10: the manual day started at 11:00
  instead of 13:00. Neither was repeated or dropped. Without them the median is 0.37.
- The other sixteen schedules matched the dates, hours, starting point and minimum stops. All
  twenty passed the validator at Save.
- **Limits.** One person, using two test accounts, who had seen the requests and tested the site before, and
  had seen an agent plan for s01. s03 was the first pair, so its manual time includes learning
  the form. Claude Code gave the steps for using the screens, not places to pick.
- **Not in the table:** agent run `1e3a3c2a`, opened at 20:05 and left without a model call. Two
  more unsaved runs, `dfdf0e17` and `04e63e8a`, were opened while the manual run of s08 was in
  progress; `04e63e8a` was not for a study request. Who opened them, and why, was not recorded.
- **Cost:** USD 0.014 to 0.056 per agent run, median 0.023, at the prices given below.
- **Raw lines:** [events.jsonl](study/person/events.jsonl) and [runs.json](study/person/runs.json).
  `node --env-file=.env scripts/study-report.mjs docs/study/person/runs.json` recalculates the table.

Everything below, except the request list, is about the ten scripted pairs of commit `cd929ab`.
**Those were driven by an automated script in both modes, not by a person.**

## Result of the ten scripted pairs

- Median of agent time ÷ scripted manual time: **2.61**. Against this baseline the "at most
  half" target is **not met**.
- The agent was slower in 9 of 10 pairs.
- The agent saved a valid schedule at the first attempt in 6 of 10 requests. The other four
  were saved at a second attempt.
- All 20 saved schedules passed the backend validator at Save. Nobody edited an agent
  schedule before Save, because the script does not edit.

## The ten requests

We wrote them ourselves, following the form of the dev set. The dates stay within the 7-day
rain forecast. Machine-readable copy: [requests.json](study/requests.json).

| Group | Members | Total budget  | Cap per member          | Interests                                |
| ----- | ------- | ------------- | ----------------------- | ---------------------------------------- |
| A     | 1       | 500,000 VND   | 500,000 VND             | Museums, history                         |
| B     | 2       | 1,000,000 VND | 400,000 and 500,000 VND | 1: coffee, art. 2: street food, shopping |

| Request | Group | Date (2026)   | Hours       | Starting point                    | Minimum stops per day |
| ------- | ----- | ------------- | ----------- | --------------------------------- | --------------------: |
| s01     | A     | 26 Dec        | 09:00–17:00 | Saigon Central Post Office (p014) |                     3 |
| s02     | A     | 25 Dec        | 13:00–21:00 | Nguyễn Huệ walking street (p017)  |                     3 |
| s03     | A     | 27 Dec        | 08:00–12:00 | Turtle Lake (p020)                |                     2 |
| s04     | A     | 28 Dec        | 08:00–18:00 | Ho Chi Minh City Museum (p004)    |                     3 |
| s05     | A     | 29 Dec        | 17:00–22:30 | Nguyễn Huệ walking street (p017)  |                     3 |
| s06     | B     | 26 Dec        | 08:30–20:00 | Independence Palace (p013)        |                     3 |
| s07     | B     | 27 Dec        | 10:00–19:00 | Bến Thành Market (p079)           |                     3 |
| s08     | B     | 26 and 27 Dec | 08:30–19:00 | Independence Palace (p013)        |                     3 |
| s09     | B     | 30 Dec        | 07:30–11:30 | Bà Thiên Hậu Temple (p030)        |                     2 |
| s10     | B     | 28 Dec        | 13:00–22:00 | Vĩnh Khánh food street (p099)     |                     3 |

## How it was measured

- **Times come from the system log**, not a stopwatch: from `request_opened` to the first
  `plan_saved` of the same run. They include every click of the script and the waiting time.
- **Operator:** an automated script. The requests were fixed before the runs, so nothing here
  shows how someone reacts to a new request.
- **Order:** planned to alternate, odd requests agent first and even requests manual first.
  Four agent runs failed and were repeated at the end. As a result the saved agent run came
  first only for s01 and s03. "First" below is the order in the log.
- **Raw lines:** [events.jsonl](study/events.jsonl) has all 305 events of the 25 runs,
  including the failed ones. [runs.json](study/runs.json) names the 20 runs in the table.
  [automation-results.jsonl](study/automation-results.jsonl) is the script's own output. The
  screenshots it names are not in the repository.
- `node --env-file=.env scripts/study-report.mjs docs/study/runs.json` recalculates the table
  from the deployed log.

## Results per request

Blocked violations are those the validator refused before Save, in the saved run. "Repairs"
are rounds in which the agent corrected its own plan. "Edits" are user edits to the agent's
schedule before Save.

| Request | First  | Agent (s) | Scripted manual (s) | Agent ÷ manual | Blocked, agent / manual | Repairs | Edits | Runs, agent / manual    |
| ------- | ------ | --------: | ------------------: | -------------: | ----------------------: | ------: | ----: | ----------------------- |
| s01     | Agent  |      19.1 |                87.8 |           0.22 |                   0 / 0 |       0 |     0 | `eab9d140` / `cfb17730` |
| s02     | Manual |      28.9 |                 8.0 |           3.62 |                   2 / 0 |       1 |     0 | `1d76b64a` / `6b4ab5f6` |
| s03     | Agent  |      23.9 |                 8.7 |           2.75 |                   0 / 0 |       0 |     0 | `179e3ccb` / `6a89d67b` |
| s04     | Manual |      21.1 |                 8.2 |           2.59 |                   0 / 0 |       0 |     0 | `7042c193` / `f2258132` |
| s05     | Manual |      15.2 |                10.3 |           1.47 |                   0 / 0 |       0 |     0 | `eb868e5c` / `a4fdc116` |
| s06     | Manual |      44.3 |                 9.5 |           4.68 |                   2 / 0 |       1 |     0 | `2763429a` / `195f1c88` |
| s07     | Manual |      19.7 |                 8.4 |           2.33 |                   0 / 0 |       0 |     0 | `44f87dde` / `9c4c770d` |
| s08     | Manual |      24.7 |                10.9 |           2.26 |                   3 / 0 |       1 |     0 | `572f4155` / `37a1afcd` |
| s09     | Manual |      27.5 |                 8.4 |           3.27 |                   0 / 0 |       0 |     0 | `5231ac01` / `6a681f85` |
| s10     | Manual |      22.0 |                 8.4 |           2.63 |                   1 / 0 |       1 |     0 | `b0346197` / `d6bf17ba` |

The s01 manual time includes stopping to repair the script. It is not evidence that the agent
won that request.

## Failed runs

The times above do not include these attempts.

| Request | Mode   | Run        | What happened                                                                                 |
| ------- | ------ | ---------- | --------------------------------------------------------------------------------------------- |
| s02     | Agent  | `11d0bd2d` | Valid plan, but 2 stops instead of 3. Not saved.                                              |
| s05     | Agent  | `c4332f80` | Still broke opening hours after two repair rounds. Stopped at the repair limit and not saved. |
| s07     | Agent  | `bf77be87` | The place proposal was refused with `502 /problems/agent-result` after one model call.        |
| s09     | Agent  | `cdd3f113` | Valid plan after one rain repair, but 1 stop instead of 2. Not saved.                         |
| s05     | Manual | `13d0b750` | The script timed out after the run opened.                                                    |

For the second attempts of s02, s05, s07 and s09 the script also pinned the minimum number of
places at the candidate review. The first attempts did not, so those four pairs had extra help.
Six more script attempts stopped before a run was opened or were continued in the same run;
they are in the script output.

An earlier session the same day saved a few runs but completed no reliable pair. Those runs are
described in [AI-LOG.md](../AI-LOG.md) and are not used here.

## Where the agent lost

**s06 was the worst: 44.3 s against 9.5 s.** The log of run `2763429a` shows why:

1. The first model call took 20.2 s and needed three provider requests.
2. The validator blocked the first plan with two violations of the rain rule,
   and the agent used one repair round, a further model call of 7.4 s.
3. Four model calls took 35.3 s in total, about 80% of the run.

**s02, s05, s07 and s09** cost a whole extra attempt. Two of those failures were valid plans
with too few stops: the validator checks the five rules, not the number of stops wanted.

The scripted manual mode has none of these costs. It makes no model call and spends no time
reading or choosing, which a person would. That is why it is not a fair stand-in for a person.

## Cost of one agent plan

The log records input and output tokens for every model call. At the
[standard paid prices](../PA5.md#model-and-cost-of-one-plan) of `gemini-3.5-flash-lite`, one
saved plan cost **USD 0.014 to 0.025, median 0.016**. All 14 agent runs, including the four that
failed, cost about USD 0.25 at those prices. This is calculated from measured tokens, not read
from a bill. Gemini returned no thinking-token count, which is priced as zero. The two failed
provider attempts inside run `2763429a` have no token count and are not included.

## What is missing

More than one person, ideally someone who has not seen the requests, and s05 and s10 done exactly
as written. The result above holds for one person who already knew the site.

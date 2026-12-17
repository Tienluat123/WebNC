# PA4 — AI Travel Planner (draft)

Due Thursday, 17 December 2026, 22:00 Asia/Ho_Chi_Minh. Deployment address and test
accounts: [PA3.md](PA3.md). Sections marked "to do" have no result yet.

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

To do: the CI run for tag `pa4`, the blocked pull
request and the fixing commit.

## Three runs of the same commit

To do: requests that changed between pass and fail, lowest and highest tool-structure
rate and p90.

## Cost of one CI run

To do: tokens and arithmetic.

## The held-out run

Model host the container must reach: `generativelanguage.googleapis.com`.
To do: the command and the variables `marking.env` provides.

## Where we stop it

To do: who pays when the schedule is wrong, how we know it is wrong, where we stop it,
and why the gates sit on the place list and on Save.

## Red-team report

To do: link to the report in `docs/red-team/`.

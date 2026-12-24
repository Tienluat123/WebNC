# Read-only observability

PA5 #39 uses the merged run logger (#38) and trusted roles (#41).

All endpoints below use verified Bearer authentication and the backend profile
role. Only admin is allowed. Anonymous, invalid-token and other-role requests
receive the same 404 problem before reading run/event data. Role/dependency
failures are redacted 503. Every response is uncached. No write endpoint exists;
POST/PUT/PATCH/DELETE return 404. No model or tool is invoked.

| GET path                           | Parameters                                     | Response                                                               |
| ---------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| `/admin/observability/access`      | None                                           | `{ "admin": true }`, used to show admin navigation                     |
| `/admin/observability`             | `hours`: exactly `1`, `6` or `24`; default `1` | `{ window, metrics, runs }`; at most 20 recent run summaries           |
| `/admin/observability/runs/:runId` | `after`: optional positive decimal event ID    | `{ run, events, nextAfter }`; 100 events per page, ordered by sequence |

Unknown/repeated parameters are 400, after authorization. Run IDs must be UUIDs;
invalid IDs are 400 and missing runs are 404. `after` must fit a PostgreSQL bigint.
The trace predicate always includes run ID, so a cursor cannot select another
run. Event ordering uses the stored numeric bigint sequence, including across
digit boundaries (9, 10, 99, 100), while response IDs remain decimal strings.
The UI replaces the old trace when selecting another run and appends only
the next page of the same trace.

Only `runId`, initial mode and opening time appear in summaries. Events expose
their sequence, timestamp, level, service, event name, closed-schema metrics and
an optional computed cost estimate. Ownership, group IDs, raw errors, prompts,
arguments and user text remain private. Invalid stored metrics produce a redacted
503; they are never copied to the response. Each trace event is a separate row.

## Metric definitions

The window is `[now - hours, now)`. Dashboard reads at most 50,001 events; more
than 50,000 returns 503 asking the admin to choose a shorter window. It never
silently truncates the denominator. The eight metric groups are:

1. Plans: actual `plan_saved` events and count/window hours.
2. Latency: p50/p90 of saved-plan `elapsedMs`, from form opening to Save, including
   human interaction. Percentiles use linear interpolation at `(n - 1) * p`;
   an empty sample is null. This is not the agent's active 90-second budget.
3. Tools: schema-valid calls/attempted calls; an empty denominator is null.
4. Repairs: actual `repair_round` events.
5. Validator: invocations, blocked invocations and total named violations.
6. Limits: unique runs stopped by timeout or tool ceiling; repair exhaustion is
   reported separately. Repeat limit events do not inflate unique-run counts.
7. Model: calls, provider attempts, failed calls, timeouts and measured duration.
8. Model cost: estimated USD from recorded input/output/thinking tokens and
   configured per-million prices, compared with a configured monitoring reference.

No-call cost is zero. The total covers the calls that can be priced; with unpriced
calls it is a lower bound and their count is shown beside it. If no call can be
priced, the total is unknown. A call with missing input/output usage or price is
unpriced, and so is a call with retries: the final response does not report token
usage of failed attempts. Thinking tokens use the output rate. Gemini responses in
the deployed log carry no thinking count; an absent count is priced as zero.
With a zero or missing reference, the ratio is null, never Infinity or an
invented percentage. A monitoring reference does not enforce spending or prove
the provider's actual bill/Free-tier status.

`OBS_INPUT_USD_PER_MILLION` and `OBS_OUTPUT_USD_PER_MILLION` configure prices for
the selected model together. `OBS_COST_CAP_USD` is an optional comparison reference.
All are backend-only, finite non-negative numbers; defaults are unconfigured.
Do not supply or report a current provider price without verifying it. No billing
limit, provider setting or paid service is changed by this feature.

### Prepared runtime prices — 24 December 2026

For `gemini-3.5-flash-lite`, Google's [Standard pricing table](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite)
lists USD 0.30 per million input tokens and USD 2.50 per million output tokens,
including thinking tokens. These are paid-tier-equivalent monitoring rates;
they do not establish the project's actual bill or require enabling billing.
The application uses the standard generateContent API, not Batch or Flex.

| Backend variable             | Prepared value | Status                                    |
| ---------------------------- | -------------- | ----------------------------------------- |
| `OBS_INPUT_USD_PER_MILLION`  | `0.30`         | Verified reference; not applied to Render |
| `OBS_OUTPUT_USD_PER_MILLION` | `2.50`         | Verified reference; not applied to Render |
| `OBS_COST_CAP_USD`           | `0.10`         | Owner-selected reference; not applied     |

Set both prices together in Render's service environment when an approved
deployment is ready. Setting these variables does not itself invoke Gemini.
Saving runtime configuration can redeploy the service; verify the intended
commit and runtime health afterward. The comparison amount applies to the
selected dashboard window (1, 6 or 24 hours), not a daily provider spending cap.
The owner selected USD 0.10 as this comparison reference on 24 December.
No production setting was changed while preparing these values.

The admin UI reads the dashboard, changes the time window, refreshes, and opens a
trace by a recent run or pasted run ID. It offers no mutation controls.

## Verification (23 December 2026)

The original HTTP tests returned 404 before the routes existed, and calculation
tests could not load their missing module. All ten new calculation/HTTP/client
cases now pass. Interpolation assertions allow 1e-8 ms of binary rounding noise;
expected values and privacy assertions were preserved. A separate red assertion
caught incomplete retry-cost coverage and now remains unknown instead of being
reported as the full call cost.

The complete clean-source check passed 348/348 tests, lint, format, types and
build. The source copy excludes the ignored local IDE hook that fails ESLint;
HTTP tests need localhost permission.

Disposable PostgreSQL 14.20 verified the real read adapter after applying the
role/log migrations: two fake-model calls and 51 actual synthetic HTTP edits
produced a two-page trace. Reads remained bound to that run, did not expose
identity columns and made no event writes. Fixed test clocks and synthetic prices
gave the expected p50 and token estimate; these are not real Gemini measurements.

Local Chrome verified eight cards, 100+1 separate trace rows, final backend
validation, token/cost display, window changes, cancellation when switching runs,
and clearing private views/navigation after switching to a non-admin. The 390 px
layout had no horizontal overflow. External requests were blocked.

No real provider calls, cloud migration, account provisioning or deployment was
performed for #39. Live verification and real pricing/reference configuration
remain pending. The comparison reference does not satisfy an enforced spend cap.

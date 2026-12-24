# Companion discovery

All routes require a verified Bearer session, return `Cache-Control: no-store`,
reject query parameters and use only the authenticated user as the actor. They
never accept a user/group/owner selector. Unknown body fields are rejected.
Writes and scoring require JSON. Problems are structured and contain no private
upstream error, credential, identity or model output.

## Consent and visibility

Preferences are independent of private account/group free-text interests. Only
the eight fixed interest codes offered by this feature may be shared. Enabling
requires at least one selection; disabling hides the person immediately on the
next backend read. Only opted-in callers can discover other opted-in people.
Each visible person has a random public companion UUID, separate from their
authentication ID. Names, emails and private profile fields are never projected.

Discovery returns up to 12 people, excluding self, blocks in either direction and
people reported by the caller. Blocking hides both people from each other;
reporting records a fixed reason and hides the target from the reporter. Neither
action sends a message. Report reasons are `spam`, `inappropriate` and `other`.
Block/report requests are idempotent for an existing own restriction while both
participants remain opted in. Unknown, self or otherwise hidden targets are 404.
There is no public moderation/identity lookup endpoint.

| Route                         | Request                                           | Success                                                                            |
| ----------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /companions`             | None                                              | 200 `{ self: { enabled, interests }, candidates: [{ id, interests }], limit: 12 }` |
| `PATCH /companions/self`      | `{ enabled: boolean, interests: InterestCode[] }` | 200 `{ enabled, interests }`                                                       |
| `POST /companions/scores`     | `{}`                                              | 200 `{ basis: "interests-only", scores: [{ id, score }] }`                         |
| `POST /companions/:id/block`  | `{}`                                              | 204                                                                                |
| `POST /companions/:id/report` | `{ reason }`                                      | 204                                                                                |

Duplicate/unknown interest codes and more than eight selections are 400. Unverified
callers receive 401; malformed UUID/body/query is 400; scoring/restricting without
opt-in is 409. Concurrent scoring for one caller is 429. Missing storage/provider,
invalid stored data, timeout or invalid model JSON is an explicit redacted 503.
Malformed JSON is 400, unsupported media type 415 and a body over 4 KB is 413.
The list remains usable without model scoring; no fallback score is fabricated.

## Model boundary

The backend executes the existing `get_profile({ member: 'self' })` JSON tool against a trusted
consented snapshot before one bounded scoring request. Its existing result schema
is unchanged: `members` contain only fresh aliases (`self`, `match-1`, etc.), fixed
interest codes and empty `visitedPlaceIds`. No eighth tool or model-supplied actor
selector is introduced. A shared profile-tool wrapper validates arguments and
results at this same boundary for the planner and companions.

Only that validated tool result and a constant instruction reach Gemini. No free
text, real name, email, authentication ID, public companion ID, group ID, report
or private account data enters the request. Function calling is disabled for the
single scoring response; it must return each supplied match alias exactly once,
with an integer score 0–100 and no extra fields. The model generation (including provider retries) has a 30-second bound.
Eligibility is queried again after the response; withdrawn/blocked/reported people
are removed before returning scores. Scores are not persisted or cached.

## Storage and verification

`companion_profiles`, `companion_blocks` and `companion_reports` are backend-only
tables with RLS and no anon/authenticated table privileges. Actor/target IDs are
resolved by the backend, never by the model. The consent/profile rows are locked
in a stable order while recording restrictions to serialize concurrent changes.

HTTP tests cover consent, two-way blocks, reporter-only hiding, identity/query
spoofing, strict requests, provider failure and captured model contents. Synthetic
models only. Published place data, money rules and the seven-tool contract remain
unchanged. A real deployment/migration and user-triggered score still need separate
verification before this issue is closed.

Companion scoring is not an itinerary run. The existing planner dashboard/SLO
continues to use planner run events; no artificial group or planner run is created
for a companion score.

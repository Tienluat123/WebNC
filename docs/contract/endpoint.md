# Places API contract - version 1

Endpoint: `GET /places`.

Status: adopted by the user on 2026-11-19 for this PA2 implementation. The user
confirmed the endpoint was already selected by the team, then accepted the public
access policy, filters, pagination, response schema and errors. This records the
user's decision, not a claim that every team member separately reviewed this file.
The user's local run passed all 35 service and HTTP tests on 2026-11-23.
See [backend status](../../backend/README.md). Numeric limits and schema choices
are project decisions, not requirements quoted from the lecturer.

Sources: [PA2 rubric](<../reference/PA2 Rubric Harness Quality Gate.pdf>),
[project brief](<../reference/AI Travel Planner Project Brief.pdf>) sections 3, 4 and 6,
[lecturer's contract example](../reference/Contract.md), and
[RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html).

PA3 note: dev and server use the same injected data reader with the class's 150
checked places. This changes the data, not this endpoint contract or access policy.

## 1. Conventions

- This contract covers only `GET /places`; there is no implicit `/v1` prefix.
- Responses are UTF-8 JSON. Successful responses use `application/json`;
  errors use `application/problem+json`. A `charset` parameter is permitted.
- Field and query names are case-sensitive. Clients ignore additional response fields.
- IDs are stable strings of 1-64 ASCII letters, digits, underscores or hyphens.
  Clients treat IDs as opaque; internal source IDs may be mapped by a data adapter.
- Prices are non-negative integer VND, never floating-point thousands of VND.
- Timestamps use UTC RFC 3339 strings with milliseconds, such as `2026-11-19T03:00:00.000Z`.
  Opening hours use the `Asia/Ho_Chi_Minh` timezone.
- Type and district identifiers are lowercase ASCII slugs matching
  `[a-z0-9]+(?:-[a-z0-9]+)*`, at most 64 characters. Display names are separate from identifiers.
- Only checked Ho Chi Minh City places with complete weekly opening hours and
  1-8 checked menu items or tickets with prices may appear. An unavailable or
  invalid data source causes an internal error, not an invented place or price.
- PA2 may use explicitly synthetic fixtures. They are not evidence that real places
  have been verified. The shared dataset is adapted when available; its exact schema
  is not assumed to be known by this document.

## 2. Errors

Every application error from this operation has the following members:

| Member   | Rule                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`   | One of the exact URI references in the table below. Resolve against the API origin.                                                                                 |
| `title`  | The exact title in the table below.                                                                                                                                 |
| `status` | Integer equal to the HTTP response status.                                                                                                                          |
| `detail` | Non-empty English description of this occurrence. Never include stack traces, secrets, database messages or local file paths. Clients must not branch on this text. |
| `errors` | Required only for `validation`: a non-empty array of `{ "parameter": string, "detail": string }`. Omitted for other types.                                          |

| Type                       | Status | Title           | Condition                                                                                                                                                   |
| -------------------------- | -----: | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/problems/validation`     |    400 | Invalid request | Unknown or repeated query parameter; invalid query value; unreadable, tampered or structurally invalid cursor; cursor used with different filters or limit. |
| `/problems/not-found`      |    404 | Not found       | The requested place ID does not exist in the catalogue.                                                                                                     |
| `/problems/cursor-expired` |    410 | Cursor expired  | An otherwise valid cursor is older than 24 hours, or its catalogue revision is no longer available. Restart from the first page.                            |
| `/problems/internal`       |    500 | Internal error  | An unexpected application or data-source failure. `detail` is always `The request could not be completed.`                                                  |

Validation returns one entry per invalid parameter name, sorted by ASCII parameter name.
For an unknown name, `parameter` contains that name. Repeated parameters are invalid
even if their values match. If both ordinary query fields and the cursor are invalid,
return ordinary field errors first; decode the cursor only after those fields pass.
Cursor failures use `parameter: "cursor"`. A malformed cursor is never treated as expired.

Example:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "/problems/validation",
  "title": "Invalid request",
  "status": 400,
  "detail": "1 query parameter is invalid.",
  "errors": [
    { "parameter": "limit", "detail": "must be an integer from 1 to 100" }
  ]
}
```

## 3. Resources

### PlaceDetail

`PlaceDetail` extends `PlaceSummary` with the place's public description and
checked menu. Descriptions are available only from this detail endpoint and are
never included in model-facing `search_places` results. It omits the
internal `city` and `checked` fields; those are dataset implementation details and
carry no meaning for API clients.

All fields below are required and non-null.

| Field            | Type and rule                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `id`             | ID as defined in section 1.                                                                       |
| `name`           | Non-empty Unicode string, at most 200 characters.                                                 |
| `description`    | Non-empty public description, at most 2,000 characters.                                           |
| `type`           | Type slug.                                                                                        |
| `district`       | District slug.                                                                                    |
| `priceLevel`     | Integer 1-4.                                                                                      |
| `indoor`         | Boolean.                                                                                          |
| `ticketPriceVnd` | Non-negative integer admission price; 0 for free admission.                                       |
| `openingHours`   | Seven `DayHours` objects, ordered Monday (1) through Sunday (7). Same shape as in `PlaceSummary`. |
| `menu`           | Array of 1-8 `MenuItem` objects, each with `id`, `name`, `priceVnd` (non-negative integer VND).   |

`MenuItem` does not expose the internal `checked` field.

### PlaceSummary

All fields below are required and non-null. Extra fields may be added compatibly.

| Field            | Type and rule                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| `id`             | ID as defined in section 1. Unique in the catalogue.                                                                  |
| `name`           | Non-empty Unicode string, at most 200 characters.                                                                     |
| `type`           | Type slug, such as `cafe` or `museum`.                                                                                |
| `district`       | District slug supplied by the catalogue, such as `district-1`. This API does not prescribe administrative boundaries. |
| `priceLevel`     | Integer 1-4: ascending catalogue price category. It is not a budget calculation or a promised VND range.              |
| `indoor`         | Boolean: true for an indoor place, false for outdoor.                                                                 |
| `ticketPriceVnd` | Non-negative integer admission price; 0 for free admission. Excludes food, transport and optional purchases.          |
| `openingHours`   | Seven `DayHours` objects, ordered Monday (1) through Sunday (7).                                                      |

`DayHours` has exactly the required fields `weekday` (integer 1-7) and `intervals`
(array of `OpeningInterval`). An empty array means closed that day.
Each interval has `startMinute` (integer 0-1439) and `endMinute` (integer 1-2880),
with `startMinute < endMinute`. Closing minutes past 1440 belong to the opening
weekday (1560 = 26:00); `openNow` also checks carryover from the previous weekday. Intervals are ordered, disjoint and half-open:
start is included, end is excluded. Overnight intervals remain on their opening weekday.
Hours describe the published weekly schedule; they do not guarantee that an
unreported exceptional closure has been discovered.

### PlacePage

| Field         | Type and rule                                                                          |
| ------------- | -------------------------------------------------------------------------------------- |
| `items`       | Array of `PlaceSummary`, length 0 to `limit`, ordered by ASCII `id` ascending.         |
| `nextCursor`  | Opaque non-empty string or `null`. Null exactly when no further matching items remain. |
| `evaluatedAt` | Timestamp captured for the first page, reused throughout this pagination walk.         |

Example resource (synthetic, not a claim about a real business):

```json
{
  "items": [
    {
      "id": "fixture-cafe-001",
      "name": "Fixture Cafe",
      "type": "cafe",
      "district": "district-1",
      "priceLevel": 2,
      "indoor": true,
      "ticketPriceVnd": 0,
      "openingHours": [
        {
          "weekday": 1,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        {
          "weekday": 2,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        {
          "weekday": 3,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        {
          "weekday": 4,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        {
          "weekday": 5,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        {
          "weekday": 6,
          "intervals": [{ "startMinute": 480, "endMinute": 1320 }]
        },
        { "weekday": 7, "intervals": [] }
      ]
    }
  ],
  "nextCursor": null,
  "evaluatedAt": "2026-11-19T03:00:00.000Z"
}
```

Menu details, photos, descriptions and personal activity are outside this summary resource;
their future endpoints are outside this PA2 contract.

## 4. Endpoints

### GET /places - search the shared checked catalogue

**Role and ownership policy:** anonymous visitors and signed-in users may
read the same public checked catalogue. No user owns these shared records. This
operation neither reads nor changes profiles, want-to-go lists, visits, reviews,
group membership, budgets or saved plans. Authentication is not required and
an Authorization header does not change the result or expose private fields.
There are no 401 or 403 responses in this operation's application contract.

A `userId`, `ownerId` or `groupId` query is an unknown parameter and returns
400 validation; it can never select another person's data.

**How the ownership rule applies here:** the PA2 rubric lists `GET /places` as a
valid endpoint choice. Its ownership rule is that the catalogue is shared and
public, so "another user's data" has no meaning for this operation: there is no
owned record a caller could be denied. The contract tests therefore enforce the
public rule instead: the same result for anonymous and authorized requests, 400
validation for `userId`, `ownerId` and `groupId`, and no private fields in any
`PlaceSummary`. Endpoints that read owned data (want-to-go lists, saved plans,
group budgets) will define and test their own 403/404 rule in their own contracts.
No private-place feature was added just to produce a 403 for this endpoint.

There is no request body. Clients must not send one; it does not supply search
parameters and the handler must not parse it as JSON or use it for filtering.

| Query parameter | Allowed value                                                                                                                  | Default       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| `type`          | One type slug. A well-formed slug absent from the catalogue produces zero matches.                                             | All types     |
| `district`      | One district slug. A well-formed slug absent from the catalogue produces zero matches.                                         | All districts |
| `priceLevel`    | Exactly `1`, `2`, `3` or `4`; exact category match.                                                                            | All levels    |
| `openNow`       | Exactly `true` or `false`. True keeps places open at `evaluatedAt`; false disables this filter.                                | `false`       |
| `openAt`        | A real `YYYY-MM-DDTHH:MM` wall-clock time in `Asia/Ho_Chi_Minh`. Keeps places open then, including breaks and overnight hours. | Not filtered  |
| `limit`         | Canonical decimal integer 1-100; no sign, whitespace, leading zeros, fraction or exponent.                                     | `20`          |
| `cursor`        | An unchanged `nextCursor` previously returned by this endpoint, at most 4096 characters.                                       | First page    |

Filters combine with AND. Empty strings and repeated parameters are invalid.
Decoded values are not trimmed or case-folded. Unknown query names are errors,
not silently ignored filters. For example, `openNow=1`, `limit=01`,
`priceLevel=cheap` and `type[]=cafe` are 400 validation.

Processing order:

1. Validate all ordinary query parameters, including duplicates, unknown names and cursor length.
2. If present, validate cursor integrity, structure and binding to the effective filters and limit.
3. Check cursor expiry and availability of its catalogue revision.
4. Load the pinned catalogue revision, filter, order and return a page.
5. Unexpected failures at any step return 500 internal.

### Paging and time

- The first request pins a catalogue revision and `evaluatedAt` from the server clock.
  An open-now check converts that timestamp to local weekday and minute in
  `Asia/Ho_Chi_Minh` and checks the weekly intervals. Seconds do not change the minute index.
- Later requests must repeat the same effective filters and limit and include the
  cursor. Omitting a parameter equals its default; query parameter order does not matter.
- A cursor is integrity-protected and bound to the revision, evaluation time,
  effective filters, limit and continuation position. It is not an authentication token.
  Clients never construct or decode it; its encoding is not part of the public contract.
- A cursor remains usable for 24 hours from first-page evaluation, including all
  catalogue revisions needed for that period. At exactly 24 hours it expires.
  Restart or loss of retained state must return 410 rather than silently switching revisions.
- While walking valid pages, later catalogue changes or clock changes never duplicate,
  skip or add items. The open-now filter uses the original time on all pages.
- `nextCursor` is non-null only if another matching item exists. It must not lead to
  an empty terminal page. An initial search with no matches returns 200 with
  `items: []` and `nextCursor: null`, never 404.
- GET has no writes or model calls. No idempotency key is needed.

Example first request:

```http
GET /places?type=cafe&district=district-1&openNow=true&limit=2
Accept: application/json, application/problem+json
```

For a continuation request, keep those filters and `limit=2`, then append
`&cursor=` followed by the URL-encoded returned cursor.

**Optional image:** a `PlaceSummary` or place detail may carry `image`
`{ url, author, license, licenseUrl, sourceUrl }` for a Wikimedia Commons photo
listed in the dataset. It is omitted when the photo cannot be fully credited.
Clients must show the author and license with the photo.

### GET /places/:id - fetch a single place with its menu

**Role and ownership policy:** same as `GET /places`. The catalogue is public;
authentication is not required and an Authorization header does not change the
result. There are no 401 or 403 responses.

There is no request body and no query parameters. Unknown query parameters return
400 validation.

**Path parameter:**

| Parameter | Rule                                                                      |
| --------- | ------------------------------------------------------------------------- |
| `id`      | An ID string matching `[A-Za-z0-9_-]{1,64}`. Any other value returns 400. |

**Processing order:**

1. Validate the `:id` path parameter format.
2. Look up the place in the current catalogue. If absent, return 404.
3. Unexpected failures return 500 internal.

**Successful response:** HTTP 200 with `Content-Type: application/json` and a
`PlaceDetail` body.

**Error responses:**

- 400 if `:id` does not match the ID pattern. `errors` contains one entry with
  `parameter: "id"`.
- 404 if the ID is well-formed but no matching place exists.
- 500 on unexpected data-source failure.

Example request:

```http
GET /places/fixture-cafe-001
Accept: application/json, application/problem+json
```

Example 404:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "/problems/not-found",
  "title": "Not found",
  "status": 404,
  "detail": "No place with id 'fixture-cafe-001' exists in the catalogue."
}
```

## 5. Versions and the legacy API

- This is version 1 of the unprefixed `/places` contract. No legacy API exists.
- Make an adopted contract change in a separate explained commit before
  implementation/test changes that depend on it.
- Adding optional response fields is compatible. Clients ignore fields they do not know.
- Renaming/removing fields, changing types or units, changing access policy, filter
  semantics, default sorting or existing error behavior is breaking. Publish a
  separately documented version such as `/v2/places` and retain `/places` until an
  announced migration and retirement date. Do not silently repurpose the old path.
- Adding an optional query parameter must preserve existing valid requests and
  cursor compatibility; old unknown-parameter tests must change only with an
  intentional documented contract change.

## Map metadata and directed travel times

`PlaceSummary` and `PlaceDetail` may include these optional public fields. Synthetic
or incomplete sources can omit them; clients must not invent coordinates.

| Field                    | Shape                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `location`               | `{ latitude, longitude, precision }`; finite latitude -90..90, longitude -180..180; precision `poi` or `street`. No additional location fields. |
| `address`                | Nonempty public address, at most 1000 characters.                                                                                               |
| `typicalDurationMinutes` | Suggested visit duration from the catalogue, integer 1..1440.                                                                                   |

The class adapter preserves all three fields. `street` denotes an approximate
position on a street, not a verified building entrance. Invalid supplied metadata
causes a redacted 500; absence alone does not exclude an otherwise valid place.
These fields participate in the catalogue revision used to bind cursors.

`GET /places/:from/travel-time/:to` returns `200 application/json` with exactly
`{ "minutes": <non-negative safe integer> }`. The value is the directed matrix
entry supplied by the data reader, including a genuine zero when present. Both
IDs must refer to public checked catalogue entries. Anonymous and signed-in
requests receive the same result. This operation performs no writes.

There are no query parameters; unknown/repeated parameters, including private
selectors, return 400 validation. IDs follow the existing 1–64 character ID rule;
invalid IDs also return 400. A missing place/pair returns 404 not-found. An
unconfigured travel reader returns 503 unavailable. Unexpected/invalid source
values return the existing redacted 500 internal problem. Errors use
`application/problem+json`; responses have `Cache-Control: no-store`.

Map lines illustrate stop order; they are not road routing. The UI uses these
backend matrix minutes for leg labels and keeps final validation in Express.

## Private place activity

The following authenticated endpoints store a user's private place activity.
They use `req.auth.userId`; no user id is accepted from the request body, and
review text is not read by any model-facing tool.

- `GET /places/mine` returns `{ wantToGo, checkIns, reviews }`, with public place
  projections for the first two collections and the user's own review records.
- `GET /places/:id/activity` returns the authenticated user's `{ wantToGo,
checkedInAt, review }` status for that place.
- `POST` and `DELETE /places/:id/want-to-go` add or remove the authenticated
  user's wanted-place marker. Both return 200 JSON.
- `POST /places/:id/check-in` records an idempotent check-in and returns 201 JSON
  with `checkedInAt`.
- `POST /places/:id/reviews` creates the user's 1–5 star review; `PATCH` on the
  same path edits only that user's existing review. Both require a check-in and
  review text must be 1–2000 characters without control characters.

Unauthenticated activity requests return 401. Unknown places return 404. A
review submitted before check-in returns 409, invalid review input returns 400,
and editing a review that does not belong to the authenticated user returns 404.
RLS and the `(user_id, place_id)` keys provide database-level ownership defense.

## Process health and frontend hosting

`GET /health` is public and returns `200 application/json`, exactly
`{ "status": "ok" }`, with `Cache-Control: no-store`. It reports a running
process, not database/model readiness, and performs no writes or provider calls.
When `SERVE_FRONTEND=true`, `/` and static build assets are served only from
`dist/`; dotfiles are excluded and API routes retain their existing auth/errors.
See [deployment preparation](../pa3/DEPLOYMENT.md).

# Weather calendar endpoint

`GET /weather?date=YYYY-MM-DD` is a public, read-only endpoint used by the
calendar. It returns the forecast for one plan date and the public holidays
whose date matches it. Weather is catalogue data, so the endpoint does not
accept a user, group, owner or location selector.

## Request and response

The `date` query parameter is required exactly once and must be a real
`YYYY-MM-DD` date. Unknown or repeated query parameters are rejected with
`400 application/problem+json`. A valid request returns `200 application/json`
with the same shape as the `get_weather` backend tool:

```json
{
  "forecastIssuedAt": "2026-12-01T00:00:00+07:00",
  "hourly": [
    { "date": "2026-12-02", "hour": 15, "rainProbabilityPercent": 80 }
  ],
  "publicHolidays": [{ "date": "2026-12-02", "name": "Example holiday" }]
}
```

The real response contains one hourly record for every available hour. The
calendar displays the maximum `rainProbabilityPercent` and any holiday names
at the top of the selected day. `404 /problems/not-found` means no forecast is
available for that date; `503 /problems/unavailable` means the weather reader
is not configured. Forecast failures never expose provider credentials or
internal errors.

# Runtime version

`GET /version` is public and returns `200 application/json` with exactly:

```json
{ "commit": "04008d4a654609da3f0167c411d0f211ed8c1802" }
```

`commit` is the backend's `RENDER_GIT_COMMIT` value. If the variable is absent or
empty, the value is `unknown`. It is never inferred from the checkout, a branch,
the frontend build or another environment variable. Both anonymous and signed-in
requests receive the same response. No other environment values are exposed.
Responses use `Cache-Control: no-store` so a previous deployment is not reported
after a deploy or rollback. The endpoint makes no model/database calls or writes.

There are no query parameters. Unknown/repeated parameters, including selectors
for environment variables, return `400 application/problem+json` with the normal
validation problem shape. Errors do not echo parameter values or secrets.

The frontend fetches this endpoint and displays the first seven characters in its
footer; `unknown` is displayed in full. A failed request is shown as unavailable,
not as a fabricated commit.

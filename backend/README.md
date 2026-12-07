# Backend — Express

Both `npm start` and `npm run dev` use [bootstrap.js](src/bootstrap.js) and the
[shared data reader and mock](src/data/mock.js); types and schemas
are documented in [contracts/README.md](src/contracts/README.md). The public places
endpoint below is reused from PA2.

This backend implements the adopted [GET /places contract](../docs/contract/endpoint.md).
Both commands load the same 12-place PA3 mock. This is not the class shared
dataset or live business data.
No database, model or external places service is called.

## Setup and run

Use Node.js 22.23.2 and npm 10.9.8, as pinned by the repository `.nvmrc` and CI.
From the repository root, run `npm ci` to install dependencies from package-lock.json.
Express is pinned to 5.1.0; package-lock.json is the installation source of truth.

Copy `.env.example` to `.env`. Set `PORT=3000` and set `CURSOR_SECRET` to a private
random value of at least 32 bytes. Generate a value locally with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the generated value in `.env`; never commit it. Reuse the same secret across
restarts so an old, signed cursor with a lost snapshot receives 410. Rotating the
secret invalidates existing signatures (400). No model API key is needed for this endpoint.

Run `npm start`, then visit:

```text
http://127.0.0.1:3000/places
http://127.0.0.1:3000/places?type=cafe&district=district-1&limit=1
http://127.0.0.1:3000/places?openNow=true&priceLevel=2
```

The server defaults to `HOST=127.0.0.1`. On a container host, set `HOST=0.0.0.0`,
use the platform-provided `PORT`, and supply a backend `CURSOR_SECRET`.
`npm start` serves the API only; deploy the frontend build separately with `/places`
proxied to the API.

To continue a search, repeat
the same filters and limit and add the URL-encoded `nextCursor` as `cursor`.
Snapshots live in memory; a restart loses them. Retain revisions in durable storage
before relying on seamless pagination across production restarts or multiple workers.

## Verification

Run `npm test` for `backend/test/**/*.test.js` (service, HTTP contract, schema and
data-reader tests); fixture helpers are not executed as test files.
Run `npm run check` for lint, format, types, tests and frontend build.
Tests use synthetic data and no real model calls. PA2 CI red/green evidence is
archived in [docs/pa2/PA2.md](../docs/pa2/PA2.md).

The public-catalogue policy remains: anonymous and signed-in requests get the same
public results; private selectors are rejected and private metadata is excluded.
Supabase Auth is available through the backend endpoints documented in
[`docs/contract/auth.md`](../docs/contract/auth.md). Set `SUPABASE_URL` and
`SUPABASE_ANON_KEY` in `.env`; do not use a service-role key. Group persistence,
confirmation and Save endpoints remain separate PA3 feature work.

## PA3 evaluation CLI

The evaluator reads the class data adapter and one JSON object per line from a
requests file. Each record contains backend-only session/group context and a
public request, for example:

```json
{
  "id": "case-1",
  "session": { "userId": "eval-user", "groupId": "eval-group" },
  "group": {
    "id": "eval-group",
    "totalBudgetVnd": 300000,
    "members": [
      {
        "userId": "eval-user",
        "memberRef": "member-1",
        "capVnd": 100000,
        "interests": ["cafe"],
        "visitedPlaceIds": []
      }
    ]
  },
  "request": { "date": "2026-12-01", "budgetVnd": 100000 }
}
```

Run it with `npm run eval:pa3 -- --data-dir backend/data/class --requests
requests.jsonl --output-dir eval-output`. The command uses Gemini through the
backend adapter, never sends `session` or `group` to the model, and writes
`plans.jsonl` and `tool-log.jsonl` to the output directory. If `weather.json`
exists in the data directory, it is loaded for the run; use `--weather-file` to
select another weather file.

## Code map

- `src/app.js`: Express factory and RFC 9457 error responses.
- `src/places.js`: validation, public field projection, filters and signed cursor paging.
- `test/fixtures/places.js`: unchanged six-place PA2 fixture for tests only.
- `src/server.js`: API startup and host binding.
- `src/bootstrap.js`: shared config, default data reader and application wiring.
- `src/data/`: injectable reader and 12-place PA3 mock.
- `src/contracts/`: shared types, JSON schemas and shape validation.
- `test/pa3/`: shared-schema and data-reader tests.
- `test/places.test.js`: dependency-free service tests.
- `test/contract/places.test.js`: HTTP checks for success and all three problem types.

The service accepts an injected catalogue loader and clock so tests can exercise
data failures and expiry without real APIs, sleeps or production-only test routes.

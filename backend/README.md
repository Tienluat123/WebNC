# Backend — Express

Both `npm start` and `npm run dev` use [bootstrap.js](src/bootstrap.js) and the
[class dataset adapter](src/data/class-dataset.js); types and schemas
are documented in [contracts/README.md](src/contracts/README.md). The public places
endpoint below is reused from PA2.

This backend implements the adopted [GET /places contract](../docs/contract/endpoint.md).
Both commands load the same 150-place class dataset. Groups and plan drafts use
PostgreSQL through the backend-only `DATABASE_URL`; Supabase verifies user tokens.
Ninh's cost/seven-tool agent is integrated; model calls require backend configuration.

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
`npm start` serves the API by default. With `SERVE_FRONTEND=true`, it also serves
the built `dist/` frontend on the same origin; `GET /health` returns the process
status. See [Render Free preparation](../docs/pa3/DEPLOYMENT.md).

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
Auth/groups and private confirmation/review/Save use the integrated Supabase Auth
and PostgreSQL stores. Ninh's real cost function is wired by default. The explicit
generation route uses Gemini only when backend `GEMINI_API_KEY` is configured;
see [the plan contract](../docs/contract/plans.md).

## PA3 agent CLI

Run `npm run eval:pa3 -- --help` for options. A JSONL input record contains `id`,
backend `session: { userId, groupId }`, a shared-schema `group`, and a public
`request`. Use `--data-dir`, `--requests`, `--weather-file` and `--output-dir` to
write `plans.jsonl`, `tool-log.jsonl` and a measured `usage-report.json`. Weather
input is required; CLI evaluation never fetches live weather. The command loads `.env` for backend-only
Gemini configuration. HTTP proposal first returns per-member scored candidates and a day frame.
After confirmation, generation reuses the authenticated draft's selection, pins
and backend-only agent context within the same tool/time limits.
The app uses cached Open-Meteo forecasts unless a weather file is configured;
missing or malformed forecasts fail validation rather than becoming dry weather.
The same seven tools use the existing validator; no duplicate auth, Save service
or validator implementation from Ninh's branch replaces the integrated modules.

## Code map

- `src/app.js`: Express factory and RFC 9457 error responses.
- `src/places.js`: validation, public field projection, filters and signed cursor paging.
- `test/fixtures/places.js`: unchanged six-place PA2 fixture for tests only.
- `src/server.js`: API startup and host binding.
- `src/bootstrap.js`: shared config, default data reader and application wiring.
- `src/data/`: class adapter, injectable reader and synthetic test data.
- `src/groups/service.js`: group/invite/self-cap behavior; `src/groups/postgres-store.js`: persistence.
- `src/contracts/`: shared types, JSON schemas and shape validation.
- `test/pa3/`: shared-schema and data-reader tests.
- `test/places.test.js`: dependency-free service tests.
- `test/contract/places.test.js`: HTTP checks for success and all three problem types.

The service accepts an injected catalogue loader and clock so tests can exercise
data failures and expiry without real APIs, sleeps or production-only test routes.

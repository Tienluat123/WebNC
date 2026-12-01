# Backend — Express

PA3 dev uses the [shared data reader and mock](src/data/mock.js); types and schemas
are documented in [contracts/README.md](src/contracts/README.md). The public places
endpoint below is reused from PA2.

This backend implements the adopted [GET /places contract](../docs/contract/endpoint.md).
`npm start` loads six legacy synthetic places; `npm run dev` loads the 12-place
PA3 mock through the shared data reader. Neither is the class shared dataset or live business data.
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

The server binds to loopback for local development. To continue a search, repeat
the same filters and limit and add the URL-encoded `nextCursor` as `cursor`.
Snapshots live in memory; a restart loses them. Retain revisions in durable storage
before relying on seamless pagination across production restarts or multiple workers.

## Verification

Run `npm test` for service, HTTP contract, schema and data-reader tests.
Run `npm run check` for lint, format, types, tests and frontend build.
Tests use synthetic data and no real model calls. PA2 CI red/green evidence is
archived in [docs/pa2/PA2.md](../docs/pa2/PA2.md).

The public-catalogue policy remains: anonymous and signed-in requests get the same
public results; private selectors are rejected and private metadata is excluded.
Auth/groups and confirmation/Save endpoints remain PA3 feature work.

## Code map

- `src/app.js`: Express factory and RFC 9457 error responses.
- `src/places.js`: validation, public field projection, filters and signed cursor paging.
- `src/fixtures.js`: six-place legacy seed for `npm start` and PA2 tests.
- `src/server.js`: local startup and environment configuration.
- `src/data/`: injectable reader and 12-place PA3 mock.
- `src/contracts/`: shared types, JSON schemas and shape validation.
- `test/pa3/`: shared-schema and data-reader tests.
- `test/places.test.js`: dependency-free service tests.
- `test/contract/places.test.js`: HTTP checks for success and all three problem types.

The service accepts an injected catalogue loader and clock so tests can exercise
data failures and expiry without real APIs, sleeps or production-only test routes.

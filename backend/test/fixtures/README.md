# Contract-test fixtures

The `GET /places` contract currently uses synthetic catalogue records from
[places.js](places.js) (moved unchanged from `backend/src/fixtures.js`). No separate JSON fixture files are required for the
present HTTP tests.

[validator.js](validator.js) provides synthetic reader/cost setup for the five-rule
tests in [../validator/](../validator/). It contains helpers, not executable tests;
the cost stub is not the application's cost implementation.

[plans.js](plans.js) runs the workflow HTTP tests with fake auth, a synthetic
reader/cost and a test-only atomic store. A database adapter is injected when
integrating with Nghi Van's work; no in-memory application fallback is installed.

Keep fixtures synthetic and public unless a future contract explicitly adds a
private/owned resource. Any future fixture for a private resource must cover
another user's denied access, paging or idempotency as required by its contract.

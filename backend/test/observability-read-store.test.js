import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostgresObservabilityReader } from '../src/observability/read-store.js';

// PostgreSQL resolves a bare `ORDER BY id` to the `id::text` output column, so
// event 10 sorts before event 2 and `after` pages repeat or skip events.
test('event queries order by the numeric sequence, not its text alias', async () => {
  const queries = [];
  const reader = createPostgresObservabilityReader({
    query: async (sql) => {
      queries.push(sql);
      return { rows: [] };
    },
  });
  await reader.listEvents({
    start: '2026-12-24T00:00:00.000Z',
    end: '2026-12-24T01:00:00.000Z',
    limit: 5,
  });
  await reader.listRunEvents('00000000-0000-4000-8000-000000000001', {
    limit: 5,
  });
  assert.equal(queries.length, 2);
  for (const sql of queries) assert.match(sql, /ORDER BY run_events\.id LIMIT/);
});

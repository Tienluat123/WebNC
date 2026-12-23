import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { problem } from '../fixtures/plans.js';

import { evaluateSlo, SLO } from '../../src/observability/slo.js';

const now = Date.parse('2026-12-23T12:00:00Z');
const runId = '10000000-0000-4000-8000-000000000039';
const privateText =
  'synthetic-private-name private@example.invalid synthetic-private-key';
async function serve(
  t,
  {
    corrupt = false,
    overflow = false,
    corruptAlerts = false,
    alertFailure = false,
  } = {},
) {
  let reads = 0;
  const run = {
    runId,
    mode: 'ai',
    openedAt: new Date(now - 60_000).toISOString(),
    ownerEmail: privateText,
    groupId: privateText,
  };
  const rows = Array.from({ length: 101 }, (_, i) => ({
    id: String(i + 1),
    level: 'info',
    time: new Date(now - 30_000 + i).toISOString(),
    service: 'planner',
    runId,
    event: 'tool_call',
    metrics: {
      tool: 'get_menu',
      source: 'model',
      durationMs: 25,
      schemaValid: true,
      ok: true,
      ...(corrupt ? { prompt: privateText } : {}),
    },
    ownerEmail: privateText,
  }));
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-observability-key-at-least-32-bytes' },
    dataReader: createMockDataReader(),
    now: () => now,
    observability: {
      sloStore: {
        async lastCheck() {
          reads++;
          if (alertFailure) throw new Error(privateText);
          return {
            ...evaluateSlo([], now),
            ...(corruptAlerts ? { email: privateText } : {}),
          };
        },
        async listAlerts() {
          reads++;
          return [
            {
              id: '20000000-0000-4000-8000-000000000040',
              createdAt: new Date(now).toISOString(),
              intentional: true,
              status: 'sent',
              sentAt: new Date(now).toISOString(),
              failure: null,
              check: {
                ...evaluateSlo([], now),
                source: 'intentional-test',
                status: 'missed',
                samples: 10,
                good: 8,
                goodShare: 0.8,
                deliveryConfigured: true,
              },
            },
          ];
        },
      },
      verifyToken: async (token) =>
        ['synthetic-admin', 'synthetic-member'].includes(token)
          ? { userId: token, role: 'admin' }
          : null,
      loadRole: async (id) => (id === 'synthetic-admin' ? 'admin' : 'member'),
      reader: {
        async listEvents() {
          reads++;
          return overflow ? Array(50_001).fill(rows[0]) : rows;
        },
        async listRuns() {
          reads++;
          return [run];
        },
        async getRun(id) {
          reads++;
          return id === runId ? run : null;
        },
        async listRunEvents(id, { after, limit }) {
          reads++;
          return rows
            .filter(
              (row) =>
                row.runId === id && BigInt(row.id) > BigInt(after ?? '0'),
            )
            .slice(0, limit);
        },
      },
    },
  });
  const server = backend.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend.close();
  });
  return {
    get reads() {
      return reads;
    },
    call(path = '', token = 'synthetic-admin', method = 'GET') {
      return fetch(
        `http://127.0.0.1:${server.address().port}/admin/observability${path}`,
        {
          method,
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'X-Role': 'admin',
          },
        },
      );
    },
  };
}

test('only a stored admin role can read dashboard data, and responses project public trace fields', async (t) => {
  const api = await serve(t);
  assert.deepEqual(await (await api.call('/access')).json(), { admin: true });
  const response = await api.call('?hours=1');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(Object.keys(body.metrics).sort(), [
    'cost',
    'latencyMs',
    'limits',
    'model',
    'plans',
    'repairs',
    'tools',
    'validator',
  ]);
  assert.equal(body.metrics.tools.schemaValidShare, 1);
  assert.deepEqual(body.runs[0], {
    runId,
    mode: 'ai',
    openedAt: new Date(now - 60_000).toISOString(),
  });
  assert.equal(JSON.stringify(body).includes(privateText), false);
});

test('anonymous, invalid and non-admin callers receive 404 before query validation or data reads', async (t) => {
  const api = await serve(t);
  for (const token of ['', 'invalid', 'synthetic-member'])
    for (const path of ['?hours=invalid', '/access', `/runs/${runId}`])
      await problem(await api.call(path, token), 404, 'not-found');
  assert.equal(api.reads, 0);
});

test('trace pages preserve individual rows and use the last event sequence for the same run', async (t) => {
  const api = await serve(t);
  const first = await (await api.call(`/runs/${runId}`)).json();
  assert.equal(first.events.length, 100);
  assert.equal(first.nextAfter, '100');
  assert.equal(first.events[0].id, '1');
  assert.equal(first.events[0].event, 'tool_call');
  assert.equal(first.events[0].costEstimateUsd, null);
  const last = await (
    await api.call(`/runs/${runId}?after=${first.nextAfter}`)
  ).json();
  assert.equal(last.events.length, 1);
  assert.equal(last.events[0].id, '101');
  assert.equal(last.nextAfter, null);
  assert.equal(JSON.stringify(first).includes(privateText), false);
  await problem(
    await api.call('/runs/20000000-0000-4000-8000-000000000039?after=100'),
    404,
    'not-found',
  );
});

test('admin queries reject unknown/repeated parameters, malformed IDs and bigint cursors', async (t) => {
  const api = await serve(t);
  for (const path of [
    '?hours=2',
    '?hours=1&hours=6',
    '?userId=private',
    '/access?hours=1',
    '/runs/bad',
    `/runs/${runId}?after=0`,
    `/runs/${runId}?after=9223372036854775808`,
    `/runs/${runId}?after=1&after=2`,
    `/runs/${runId}?hours=1`,
  ])
    await problem(await api.call(path), 400, 'validation');
  assert.equal(api.reads, 0);
});

test('corrupt stored metrics and oversized windows fail explicitly without leaking private text', async (t) => {
  for (const options of [{ corrupt: true }, { overflow: true }]) {
    const api = await serve(t, options);
    const body = await problem(await api.call(), 503, 'unavailable');
    assert.equal(JSON.stringify(body).includes(privateText), false);
    if (options.corrupt)
      await problem(await api.call(`/runs/${runId}`), 503, 'unavailable');
  }
});

test('observability has no write behavior', async (t) => {
  const api = await serve(t);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
    for (const path of ['', `/runs/${runId}`])
      await problem(
        await api.call(path, 'synthetic-admin', method),
        404,
        'not-found',
      );
  assert.equal(api.reads, 0);
});

test('SLO history is admin-only, read-only and rejects private or corrupt stored payloads', async (t) => {
  const api = await serve(t);
  for (const token of ['', 'invalid', 'synthetic-member'])
    await problem(
      await api.call('/alerts?email=private', token),
      404,
      'not-found',
    );
  await problem(await api.call('/alerts?hours=1'), 400, 'validation');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
    await problem(
      await api.call('/alerts', 'synthetic-admin', method),
      404,
      'not-found',
    );
  assert.equal(api.reads, 0);
  const response = await api.call('/alerts');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(body.definition, SLO);
  assert.equal(body.lastCheck.status, 'insufficient');
  assert.equal(body.alerts[0].intentional, true);
  assert.equal(body.alerts[0].status, 'sent');
  assert.equal(JSON.stringify(body).includes(privateText), false);
  for (const options of [{ corruptAlerts: true }, { alertFailure: true }]) {
    const broken = await serve(t, options);
    const error = await problem(
      await broken.call('/alerts'),
      503,
      'unavailable',
    );
    assert.equal(JSON.stringify(error).includes(privateText), false);
  }
});

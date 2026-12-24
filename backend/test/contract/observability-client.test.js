import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createObservabilityClient,
  ObservabilityError,
} from '../../../frontend/src/api/observability.ts';
import { summarizeEvents } from '../../src/observability/dashboard.js';

test('admin client sends read-only authenticated requests and refuses private or malformed success fields', async (t) => {
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const requests = [];
  const runId = '10000000-0000-4000-8000-000000000039';
  const end = Date.parse('2026-12-23T12:00:00Z');
  const dashboard = {
    window: {
      start: new Date(end - 6 * 3_600_000).toISOString(),
      end: new Date(end).toISOString(),
      hours: 6,
    },
    metrics: summarizeEvents([], { start: end - 6 * 3_600_000, end }),
    runs: [],
  };
  const trace = {
    run: { runId, mode: 'manual', openedAt: new Date(end).toISOString() },
    events: [],
    nextAfter: null,
  };
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return Response.json(String(url).includes('/runs/') ? trace : dashboard);
  };
  const client = createObservabilityClient('synthetic-admin');
  assert.deepEqual(await client.dashboard(6), dashboard);
  assert.deepEqual(await client.trace(runId, '100'), trace);
  assert.ok(requests[0].url.endsWith('?hours=6'));
  assert.ok(requests[1].url.endsWith(`/${runId}?after=100`));
  for (const { options } of requests) {
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer synthetic-admin');
    assert.equal(options.body, undefined);
  }
  globalThis.fetch = async () =>
    Response.json({ ...trace, ownerEmail: 'private@example.invalid' });
  await assert.rejects(client.trace(runId), /đúng định dạng/);
  globalThis.fetch = async () =>
    Response.json({ detail: 'The resource is unavailable.' }, { status: 404 });
  await assert.rejects(
    client.dashboard(1),
    (error) => error instanceof ObservabilityError && error.status === 404,
  );
});

test('alert-history client uses the authenticated read boundary and rejects private extra fields', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const { SLO } = await import('../../src/observability/slo-schemas.js');
  const history = { definition: SLO, lastCheck: null, alerts: [] };
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), '/admin/observability/alerts');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer synthetic-admin');
    assert.equal(options.body, undefined);
    return Response.json(history);
  };
  const client = createObservabilityClient('synthetic-admin');
  assert.deepEqual(await client.alerts(), history);
  globalThis.fetch = async () =>
    Response.json({ ...history, email: 'private@example.invalid' });
  await assert.rejects(client.alerts(), /đúng định dạng/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompanionsClient } from '../../../frontend/src/api/companions.ts';

test('companion client validates public results and sends only the chosen preferences/restriction body', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const id = '10000000-0000-4000-8000-000000000001';
  const requests = [];
  const listing = {
    self: { enabled: true, interests: ['museum'] },
    candidates: [{ id, interests: ['art'] }],
    limit: 12,
  };
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).endsWith('/scores'))
      return Response.json({
        basis: 'interests-only',
        scores: [{ id, score: 73 }],
      });
    if (String(url).endsWith('/block') || String(url).endsWith('/report'))
      return new Response(null, { status: 204 });
    if (String(url).endsWith('/self')) return Response.json(listing.self);
    return Response.json(listing);
  };
  const api = createCompanionsClient('synthetic-companion-token');
  assert.deepEqual(await api.list(), listing);
  await api.save({ enabled: true, interests: ['museum'] });
  assert.deepEqual((await api.scores()).scores, [{ id, score: 73 }]);
  await api.block(id);
  await api.report(id, 'spam');
  for (const request of requests) {
    assert.equal(
      request.options.headers.Authorization,
      'Bearer synthetic-companion-token',
    );
    assert.equal(request.options.cache, 'no-store');
  }
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    enabled: true,
    interests: ['museum'],
  });
  assert.deepEqual(JSON.parse(requests[4].options.body), { reason: 'spam' });
  globalThis.fetch = async () =>
    Response.json({ ...listing, ownerEmail: 'private@example.invalid' });
  await assert.rejects(api.list(), /định dạng/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockDataset, mockSession } from '../../src/data/mock/dataset.js';
import { costFor, now } from '../fixtures/validator.js';
import { createTestPlansStore } from '../fixtures/plans.js';

const request = {
  date: '2026-12-01',
  startPlaceId: 'mock-place-1',
  startMinute: 480,
  endMinute: 1080,
};

/** Asks the web app for a proposal while the provider, a fake `fetch`, answers
 * 503 to the first `failures` requests.
 * @param {import('node:test').TestContext} t @param {number} failures */
async function propose(t, failures) {
  const realFetch = globalThis.fetch;
  const dataset = createMockDataset();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/'))
      return realFetch(url, init);
    calls += 1;
    if (calls <= failures)
      return new Response('', { status: 503, headers: { 'retry-after': '0' } });
    const candidates = dataset.places.slice(0, 8).map(({ id }) => ({
      placeId: id,
      score: 7,
      reason: 'Open on the requested day.',
      memberScores: dataset.groups[0].members.map((member) => ({
        memberRef: member.memberRef,
        score: 7,
        reason: 'Fits.',
      })),
      timeOfDay: 'morning',
    }));
    return Response.json({
      candidates: [
        { content: { parts: [{ text: JSON.stringify({ candidates }) }] } },
      ],
    });
  });
  const { app } = createBackend({
    dataReader: createMockDataReader(),
    now,
    env: {
      CURSOR_SECRET: 'synthetic-plan-contract-key-at-least-32-bytes',
      GEMINI_API_KEY: 'synthetic-provider-key',
    },
    planner: {
      store: createTestPlansStore(),
      computeCost: async () => costFor(),
      verifyToken: async () => ({ userId: mockSession.userId }),
    },
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const response = await realFetch(
    `http://127.0.0.1:${address.port}/groups/${mockSession.groupId}/plans/propose`,
    {
      method: 'POST',
      headers: {
        Authorization: 'Bearer synthetic',
        'Content-Type': 'application/json',
        Connection: 'close',
      },
      body: JSON.stringify(request),
    },
  );
  return { status: response.status, body: await response.json(), calls };
}

test('the web app asks an overloaded model again, up to six times', async (t) => {
  const { status, calls } = await propose(t, 5);
  assert.equal(status, 201);
  assert.equal(calls, 6);
});

test('the web app gives up after six attempts and says it is unavailable', async (t) => {
  const { status, body, calls } = await propose(t, Infinity);
  assert.equal(status, 503);
  assert.equal(body.type, '/problems/unavailable');
  assert.equal(calls, 6);
});

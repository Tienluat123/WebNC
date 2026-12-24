import test from 'node:test';
import assert from 'node:assert/strict';
import { createGroup } from '../../../frontend/src/api/groups.ts';
import { saveReview } from '../../../frontend/src/api/placeActivity.ts';

// A real Request rejects the same headers a browser does.
async function sent(t, call) {
  /** @type {Request[]} */
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(new Request(new URL(url, 'http://localhost'), options));
    return Response.json({});
  });
  await call();
  assert.equal(requests.length, 1);
  return requests[0];
}

test('browser client sends a Vietnamese review as the JSON body', async (t) => {
  const review = { rating: 5, text: 'Đẹp, sẽ quay lại cùng nhóm' };
  for (const update of [false, true]) {
    const request = await sent(t, () =>
      saveReview('synthetic', 'p001', review, update),
    );
    assert.equal(request.method, update ? 'PATCH' : 'POST');
    assert.equal(request.headers.get('content-type'), 'application/json');
    assert.equal(request.headers.has('body'), false);
    assert.deepEqual(await request.json(), review);
    t.mock.restoreAll();
  }
});

test('browser client sends a new group only in the JSON body', async (t) => {
  const group = { totalBudgetVnd: 900000, capVnd: 300000 };
  const request = await sent(t, () => createGroup('synthetic', group));
  assert.equal(request.headers.has('body'), false);
  assert.deepEqual(await request.json(), group);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createFixtureCatalogue } from '../fixtures/places.js';
import {
  createClassDataReader,
  CLASS_DATA_DIR,
} from '../../src/data/class-dataset.js';

async function serve(t, overrides = {}) {
  const app = createApp({
    loadCatalogue: createFixtureCatalogue,
    cursorSecret: 'synthetic-http-test-secret-not-a-real-key',
    now: () => Date.parse('2026-11-19T03:00:00.000Z'),
    ...overrides,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  );
  return (path, options) =>
    fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
}

async function readProblem(response) {
  assert.match(
    response.headers.get('content-type'),
    /^application\/problem\+json/,
  );
  return response.json();
}

function assertProblemShape(problem, status, type, title) {
  const expectedKeys =
    type === '/problems/validation'
      ? ['detail', 'errors', 'status', 'title', 'type']
      : ['detail', 'status', 'title', 'type'];
  assert.deepEqual(Object.keys(problem).sort(), expectedKeys.sort());
  assert.equal(problem.status, status);
  assert.equal(problem.type, type);
  assert.equal(problem.title, title);
  assert.equal(typeof problem.detail, 'string');
  assert.ok(problem.detail.length > 0);
}

function assertDetailShape(place) {
  assert.deepEqual(
    Object.keys(place).sort(),
    [
      'id',
      'name',
      'type',
      'district',
      'priceLevel',
      'indoor',
      'ticketPriceVnd',
      'openingHours',
      'menu',
    ].sort(),
  );
  assert.equal(typeof place.id, 'string');
  assert.equal(typeof place.name, 'string');
  assert.equal(typeof place.type, 'string');
  assert.equal(typeof place.district, 'string');
  assert.ok(place.priceLevel >= 1 && place.priceLevel <= 4);
  assert.equal(typeof place.indoor, 'boolean');
  assert.ok(
    Number.isInteger(place.ticketPriceVnd) && place.ticketPriceVnd >= 0,
  );
  assert.equal(place.openingHours.length, 7);
  assert.deepEqual(
    place.openingHours.map((day) => day.weekday),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.ok(place.menu.length >= 1 && place.menu.length <= 8);
  for (const item of place.menu) {
    assert.deepEqual(
      Object.keys(item).sort(),
      ['id', 'name', 'priceVnd'].sort(),
    );
    assert.equal(typeof item.id, 'string');
    assert.equal(typeof item.name, 'string');
    assert.ok(Number.isInteger(item.priceVnd) && item.priceVnd >= 0);
  }
}

test('GET /places/:id returns 200 with PlaceDetail including menu', async (t) => {
  const request = await serve(t);
  const response = await request('/places/fixture-cafe-001');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  const place = await response.json();
  assert.equal(place.id, 'fixture-cafe-001');
  assertDetailShape(place);
});

test('GET /places/:id does not expose city or checked fields', async (t) => {
  const request = await serve(t);
  const place = await (await request('/places/fixture-cafe-001')).json();
  assert.equal('city' in place, false);
  assert.equal('checked' in place, false);
  for (const item of place.menu) {
    assert.equal('checked' in item, false);
  }
});

test('GET /places/:id is public — same result with and without auth', async (t) => {
  const request = await serve(t);
  const anonymous = await (await request('/places/fixture-museum-001')).json();
  const authed = await (
    await request('/places/fixture-museum-001', {
      headers: { Authorization: 'Bearer synthetic-user-a' },
    })
  ).json();
  assert.deepEqual(anonymous, authed);
});

test('GET /places/:id returns 404 for a well-formed id that does not exist', async (t) => {
  const request = await serve(t);
  const response = await request('/places/does-not-exist');
  assert.equal(response.status, 404);
  const body = await readProblem(response);
  assertProblemShape(body, 404, '/problems/not-found', 'Not found');
});

test('GET /places/:id returns 400 for an invalid id format', async (t) => {
  const request = await serve(t);
  for (const id of ['', '!invalid', 'a'.repeat(65)]) {
    // Express strips empty segments, so test via direct character set violation
    if (id === '') continue;
    const response = await request(`/places/${encodeURIComponent(id)}`);
    assert.equal(response.status, 400, `expected 400 for id: ${id}`);
    const body = await readProblem(response);
    assertProblemShape(body, 400, '/problems/validation', 'Invalid request');
    assert.ok(body.errors.some((e) => e.parameter === 'id'));
  }
});

test('GET /places/:id returns 400 for unexpected query parameters', async (t) => {
  const request = await serve(t);
  const response = await request('/places/fixture-cafe-001?limit=10');
  assert.equal(response.status, 400);
  const body = await readProblem(response);
  assertProblemShape(body, 400, '/problems/validation', 'Invalid request');
  assert.ok(body.errors.some((e) => e.parameter === 'limit'));
});

test('GET /places/:id returns 500 on loader failure', async (t) => {
  const request = await serve(t, {
    loadCatalogue: () => {
      throw new Error('private-db-password');
    },
  });
  const response = await request('/places/fixture-cafe-001');
  assert.equal(response.status, 500);
  const body = await readProblem(response);
  assertProblemShape(body, 500, '/problems/internal', 'Internal error');
  assert.equal(body.detail, 'The request could not be completed.');
});

test('class catalogue keeps all 150 places across pages, one-item menus and late closing hours', async (t) => {
  const reader = createClassDataReader(CLASS_DATA_DIR);
  const request = await serve(t, { loadCatalogue: () => reader.listPlaces() });
  const firstResponse = await request('/places?limit=100');
  assert.equal(firstResponse.status, 200);
  assert.match(firstResponse.headers.get('content-type'), /^application\/json/);
  const first = await firstResponse.json();
  assert.equal(first.items.length, 100);
  assert.equal(typeof first.nextCursor, 'string');
  const secondResponse = await request(
    `/places?limit=100&cursor=${encodeURIComponent(first.nextCursor)}`,
  );
  assert.equal(secondResponse.status, 200);
  const second = await secondResponse.json();
  assert.equal(second.items.length, 50);
  assert.equal(second.nextCursor, null);
  assert.equal(
    new Set([...first.items, ...second.items].map((place) => place.id)).size,
    150,
  );
  const detailResponse = await request('/places/p005');
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  assertDetailShape(detail);
  assert.equal(detail.menu.length, 1);
  const overnight = await (await request('/places/p053')).json();
  assert.deepEqual(overnight.openingHours[0].intervals, [
    { startMinute: 600, endMinute: 1500 },
  ]);
});

test('public openNow includes Sunday overnight carryover until its exclusive closing instant', async (t) => {
  const [place] = createFixtureCatalogue();
  place.menu = place.menu.slice(0, 1);
  place.openingHours.forEach((day) => {
    day.intervals = [];
  });
  place.openingHours[6].intervals = [{ startMinute: 1020, endMinute: 1560 }];
  let time = Date.parse('2026-12-07T01:59:00+07:00');
  const request = await serve(t, {
    loadCatalogue: () => [place],
    now: () => time,
  });
  const open = await request('/places?openNow=true');
  assert.equal(open.status, 200);
  assert.deepEqual(
    (await open.json()).items.map((entry) => entry.id),
    [place.id],
  );
  const detailResponse = await request(`/places/${place.id}`);
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  assertDetailShape(detail);
  assert.equal(detail.openingHours[6].intervals[0].endMinute, 1560);
  time = Date.parse('2026-12-07T02:00:00+07:00');
  assert.deepEqual(
    (await (await request('/places?openNow=true')).json()).items,
    [],
  );
});

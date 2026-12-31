import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createMockDataReader } from '../../src/data/mock.js';

async function serve(t, weatherReader = createMockDataReader()) {
  const app = createApp({
    weatherReader,
    loadCatalogue: async () => [],
    cursorSecret: 'synthetic-weather-contract-secret-32-bytes',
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
  return (path) => fetch(`http://127.0.0.1:${server.address().port}${path}`);
}

test('GET /weather returns the hourly forecast and public holidays', async (t) => {
  const request = await serve(t);
  const response = await request('/weather?date=2026-12-02');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  const weather = await response.json();
  assert.deepEqual(Object.keys(weather).sort(), [
    'forecastIssuedAt',
    'hourly',
    'publicHolidays',
  ]);
  assert.equal(weather.hourly.length, 24);
  assert.equal(weather.hourly[15].rainProbabilityPercent, 80);
  assert.deepEqual(weather.publicHolidays, []);
});

test('GET /weather rejects missing, repeated and unknown query parameters', async (t) => {
  const request = await serve(t);
  for (const path of [
    '/weather',
    '/weather?date=2026-12-02&date=2026-12-03',
    '/weather?day=2026-12-02',
  ]) {
    const response = await request(path);
    assert.equal(response.status, 400);
    assert.match(
      response.headers.get('content-type'),
      /^application\/problem\+json/,
    );
    const problem = await response.json();
    assert.equal(problem.type, '/problems/validation');
    assert.ok(Array.isArray(problem.errors));
  }
});

test('GET /weather returns 404 when the forecast has no date', async (t) => {
  const request = await serve(t);
  const response = await request('/weather?date=2027-01-01');
  assert.equal(response.status, 404);
  assert.equal((await response.json()).type, '/problems/not-found');
});

test('GET /weather returns 503 when weather is not configured', async (t) => {
  const app = createApp({
    loadCatalogue: async () => [],
    cursorSecret: 'synthetic-weather-contract-secret-32-bytes',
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
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/weather?date=2026-12-02`,
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).type, '/problems/unavailable');
});

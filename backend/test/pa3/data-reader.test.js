import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataReader, DataReaderError } from '../../src/data/reader.js';
import { createMockDataReader } from '../../src/data/mock.js';
import {
  createMockDataset,
  createMockPlan,
  mockSession,
} from '../../src/data/mock/dataset.js';
import { parsePlan } from '../../src/contracts/validate.js';

/** @param {string} code */
const isCode = (code) => (error) =>
  error instanceof DataReaderError && error.code === code;

test('mock is explicit, repeatable and has twelve complete places, split hours and a closed weekday', async () => {
  const reader = createMockDataReader();
  assert.equal(reader.info.synthetic, true);
  assert.equal(reader.info.version, 'synthetic-pa3-v1');
  const places = await reader.listPlaces();
  assert.equal(places.length, 12);
  assert.ok(
    places.every(
      (place) =>
        place.checked && place.menu.length >= 3 && place.menu.length <= 8,
    ),
  );
  assert.equal(places[1].openingHours[0].intervals.length, 2);
  assert.deepEqual(places[1].openingHours[6].intervals, []);
  assert.deepEqual(createMockDataset(), createMockDataset());
  parsePlan(createMockPlan());
});

test('data snapshots are isolated from callers and from the original input', async () => {
  const source = createMockDataset();
  const reader = createDataReader(source);
  source.places[0].menu[0].priceVnd = 1;
  const place = await reader.getPlace('mock-place-1');
  assert.equal(place.menu[0].priceVnd, 10000);
  place.menu[0].priceVnd = 2;
  (await reader.listPlaces())[0].name = 'changed';
  (await reader.getGroup(mockSession)).members[0].capVnd = 0;
  assert.equal((await reader.getPlace('mock-place-1')).menu[0].priceVnd, 10000);
  assert.equal(
    (await reader.getPlace('mock-place-1')).name,
    'Synthetic place 1',
  );
  assert.equal((await reader.getGroup(mockSession)).members[0].capVnd, 50000);
});

test('group context requires membership and model profile projects only aliases/interests/visited', async () => {
  const reader = createMockDataReader();
  const group = await reader.getGroup(mockSession);
  assert.equal(group.members.length, 4);
  assert.equal(new Set(group.members.map(({ capVnd }) => capVnd)).size, 4);
  await assert.rejects(
    reader.getGroup({ ...mockSession, userId: 'outsider' }),
    isCode('GROUP_ACCESS_DENIED'),
  );
  await assert.rejects(
    reader.getProfile({ ...mockSession, groupId: 'another-group' }),
    isCode('GROUP_ACCESS_DENIED'),
  );
  const profile = await reader.getProfile(mockSession);
  for (const member of profile.members) {
    assert.deepEqual(Object.keys(member).sort(), [
      'interests',
      'memberRef',
      'visitedPlaceIds',
    ]);
  }
  const serialized = JSON.stringify(profile);
  assert.ok(!serialized.includes('synthetic-user'));
  assert.ok(!serialized.includes('synthetic-group'));
});

test('travel is directed, includes origin and never invents a zero for missing data', async () => {
  const reader = createMockDataReader();
  assert.equal(await reader.getTravelTime('mock-place-1', 'mock-place-1'), 0);
  assert.notEqual(
    await reader.getTravelTime('mock-start', 'mock-place-1'),
    await reader.getTravelTime('mock-place-1', 'mock-start'),
  );
  await assert.rejects(
    reader.getTravelTime('missing', 'mock-place-1'),
    isCode('TRAVEL_TIME_NOT_FOUND'),
  );
  await assert.rejects(reader.getPlace('missing'), isCode('PLACE_NOT_FOUND'));
});

test('weather is deterministic/file-adapter ready and includes a rain case above sixty percent', async () => {
  const reader = createMockDataReader();
  const weather = await reader.getWeather('2026-12-02');
  assert.equal(weather.hourly.length, 24);
  assert.equal(
    weather.hourly.find(({ hour }) => hour === 15)?.rainProbabilityPercent,
    80,
  );
  assert.equal((await reader.getPlace('mock-place-3')).indoor, false);
  weather.hourly[0].rainProbabilityPercent = 99;
  assert.equal(
    (await reader.getWeather('2026-12-02')).hourly[0].rainProbabilityPercent,
    10,
  );
  await assert.rejects(
    reader.getWeather('2026-12-08'),
    isCode('WEATHER_NOT_FOUND'),
  );
});

test('duplicate identifiers, aliases and matrix entries are rejected instead of overwritten', () => {
  const cases = [
    (data) => data.places.push(structuredClone(data.places[0])),
    (data) =>
      data.groups[0].members.push(structuredClone(data.groups[0].members[0])),
    (data) => data.travelTimes.push(structuredClone(data.travelTimes[0])),
    (data) => data.weather.hourly.push(structuredClone(data.weather.hourly[0])),
  ];
  for (const mutate of cases) {
    const data = createMockDataset();
    mutate(data);
    assert.throws(() => createDataReader(data), isCode('DUPLICATE_DATA'));
  }
});

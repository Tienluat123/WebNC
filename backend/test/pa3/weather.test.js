import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import {
  fetchWeatherSnapshot,
  withLiveWeather,
  withForecastSnapshot,
} from '../../src/data/weather.js';

const now = () => Date.parse('2026-12-08T03:00:00Z');
const hours = Array.from(
  { length: 48 },
  (_, i) =>
    `2026-12-${String(8 + Math.floor(i / 24)).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}:00`,
);
const payload = {
  hourly: {
    time: hours,
    precipitation_probability: hours.map((_, i) => (i === 10 ? 75 : 10)),
  },
};

test('live weather uses checked hourly probabilities and shares a fresh snapshot across dates', async () => {
  let calls = 0;
  const reader = withLiveWeather(createMockDataReader(), {
    now,
    fetchImpl: async () => {
      calls++;
      return Response.json(payload);
    },
  });
  const [first, second] = await Promise.all([
    reader.getWeather('2026-12-08'),
    reader.getWeather('2026-12-09'),
  ]);
  assert.equal(calls, 1);
  assert.equal(first.hourly.length, 24);
  assert.equal(second.hourly.length, 24);
  assert.equal(first.hourly[10].rainProbabilityPercent, 75);
  assert.equal(first.forecastIssuedAt, new Date(now()).toISOString());
  first.hourly[0].rainProbabilityPercent = 0;
  assert.equal(
    (await reader.getWeather('2026-12-08')).hourly[0].rainProbabilityPercent,
    10,
  );
});

test('invalid or missing forecast coverage and provider failure never become synthetic dry weather', async () => {
  for (const value of [
    { hourly: { ...payload.hourly, precipitation_probability: [null] } },
    {
      hourly: {
        ...payload.hourly,
        time: [...hours, hours[0]],
        precipitation_probability: [
          ...payload.hourly.precipitation_probability,
          10,
        ],
      },
    },
  ])
    await assert.rejects(
      fetchWeatherSnapshot({
        now,
        fetchImpl: async () => Response.json(value),
      }),
      { code: 'WEATHER_NOT_FOUND' },
    );
  const reader = withLiveWeather(createMockDataReader(), {
    now,
    fetchImpl: async () => new Response('', { status: 503 }),
  });
  await assert.rejects(reader.getWeather('2026-12-08'), {
    code: 'WEATHER_NOT_FOUND',
  });
  await assert.rejects(reader.getWeather('2026-12-20'), {
    code: 'WEATHER_NOT_FOUND',
  });
});

test('outdoor forecast capture completes before the validator clock and reuses a failure consistently', async () => {
  const base = createMockDataReader();
  let time = now();
  let calls = 0;
  const reader = {
    ...base,
    getPlace: async (id) => ({ ...(await base.getPlace(id)), indoor: false }),
    getWeather: async () => {
      calls++;
      time += 1000;
      return {
        forecastIssuedAt: new Date(time).toISOString(),
        hourly: [{ date: '2026-12-08', hour: 9, rainProbabilityPercent: 70 }],
        publicHolidays: [],
      };
    },
  };
  const plan = {
    days: [
      {
        date: '2026-12-08',
        startPlaceId: 'mock-place-1',
        startMinute: 480,
        endMinute: 1080,
        stops: [
          {
            placeId: 'mock-place-1',
            startMinute: 540,
            endMinute: 600,
            items: [],
          },
        ],
      },
    ],
  };
  const captured = await withForecastSnapshot(reader, plan);
  const validationTime = time;
  assert.ok(
    Date.parse((await captured.getWeather('2026-12-08')).forecastIssuedAt) <=
      validationTime,
  );
  assert.equal(calls, 1);
});

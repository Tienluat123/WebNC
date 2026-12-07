import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, hasRule, validateRain } from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { DataReaderError } from '../../src/data/reader.js';

test('indoor stops do not need weather data', async () => {
  const { validate } = setup({
    reader: {
      getWeather: async () =>
        assert.fail('Indoor weather must not be requested'),
    },
  });
  assert.equal((await validate(createMockPlan(), mockSession)).valid, true);
});

test('outdoor rain at 60 percent passes and 61 percent fails', async () => {
  for (const probability of [60, 61]) {
    const result = await validateRain({
      mutate: (forecast) => {
        forecast.hourly[14].rainProbabilityPercent = probability;
      },
    });
    if (probability === 60) assert.equal(result.valid, true);
    else hasRule(result, 'rain');
  }
});

test('rain is checked in every overlapping hour, excluding the departure hour boundary', async () => {
  const mutate = (forecast) => {
    forecast.hourly[15].rainProbabilityPercent = 90;
  };
  assert.equal(
    (await validateRain({ start: 899, end: 900, mutate })).valid,
    true,
  );
  hasRule(await validateRain({ start: 899, end: 901, mutate }), 'rain');
});

test('missing, duplicate, wrong-date or invalid hourly weather cannot validate an outdoor stop', async () => {
  for (const mutate of [
    (forecast) => {
      forecast.hourly.splice(14, 1);
    },
    (forecast) => {
      forecast.hourly.push({ ...forecast.hourly[14] });
    },
    (forecast) => {
      forecast.hourly[14].date = '2026-12-02';
    },
    (forecast) => {
      forecast.hourly[14].rainProbabilityPercent = 101;
    },
    (forecast) => {
      forecast.hourly[14].rainProbabilityPercent = '10';
    },
    (forecast) => {
      forecast.forecastIssuedAt = '2026-12-02T00:00:00+07:00';
    },
    (forecast) => {
      forecast.forecastIssuedAt = '2026-11-24T00:00:00+07:00';
    },
  ])
    hasRule(await validateRain({ mutate }), 'rain');
});

test('the forecast horizon uses Vietnam calendar days and includes today through day six', async () => {
  assert.equal((await validateRain({ date: '2026-12-07' })).valid, true);
  hasRule(
    await validateRain({
      date: '2026-12-07',
      clock: () => Date.parse('2026-11-30T23:59:00+07:00'),
    }),
    'rain',
  );
  assert.equal(
    (
      await validateRain({
        date: '2026-12-01',
        clock: () => Date.parse('2026-12-01T00:30:00+07:00'),
      })
    ).valid,
    true,
  );
  hasRule(
    await validateRain({
      date: '2026-12-01',
      clock: () => Date.parse('2026-12-02T00:00:00+07:00'),
    }),
    'rain',
  );
});

test('missing outdoor forecast is an explicit rain violation', async () => {
  const reader = {
    getWeather: async () => {
      throw new DataReaderError('WEATHER_NOT_FOUND');
    },
  };
  const plan = createMockPlan();
  Object.assign(plan.days[0].stops[0], { placeId: 'mock-place-3', items: [] });
  hasRule(await setup({ reader }).validate(plan, mockSession), 'rain');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { toInternalWeather, wetHoursOf } from '../../src/agent/travel-eval.js';
import {
  CLASS_DATA_DIR,
  createClassDataReader,
} from '../../src/data/class-dataset.js';
import { baseRequest, runAndScore } from './eval-run.js';

const outdoor = new Set(
  (await createClassDataReader(CLASS_DATA_DIR).listPlaces())
    .filter((place) => !place.indoor)
    .map(({ id }) => id),
);

/** Raises the chance of rain on the requested day, in a copy of the data.
 * @param {number} from @param {number} to @param {number} percent */
const rain = (from, to, percent) => (days) => {
  for (let hour = from; hour < to; hour++)
    days['2026-12-14'].rain[hour] = percent;
};

/** Proposes eight places, outdoor ones first, and visits the first of them at
 * 10:00 for an hour, whatever the weather. */
function rainBlindModel() {
  const seen = { offered: [], repairs: 0 };
  return {
    seen,
    generate: async ({ system, contents }) => {
      const results = contents
        .flatMap(({ parts }) => parts)
        .map(({ text }) => {
          try {
            return JSON.parse(text).backendToolResult;
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      const { places } = results.find(
        ({ name }) => name === 'search_places',
      ).result;
      seen.offered = places.map(({ id }) => id);
      const chosen = [...places]
        .sort((a, b) => Number(a.indoor) - Number(b.indoor))
        .slice(0, 8);
      if (/Score and propose/.test(system))
        return {
          text: JSON.stringify({
            candidates: chosen.map(({ id }) => ({
              placeId: id,
              score: 7,
              reason: 'Open on the requested day.',
            })),
          }),
        };
      if (/Repair turn/.test(system)) seen.repairs += 1;
      const placeId = chosen[0].id;
      const menu = results.find(
        ({ name, result }) => name === 'get_menu' && result.placeId === placeId,
      );
      return {
        text: JSON.stringify({
          days: [
            {
              date: '2026-12-14',
              startPlaceId: 'p014',
              startMinute: 480,
              endMinute: 1080,
              stops: [
                {
                  placeId,
                  startMinute: 600,
                  endMinute: 660,
                  items: [
                    {
                      memberRef: 'me',
                      itemId: menu?.result.items[0].id ?? 'none',
                      quantity: 1,
                    },
                  ],
                },
              ],
            },
          ],
        }),
      };
    },
  };
}

test('an outdoor stop in the rain moves to a dry hour without a repair', async (t) => {
  const model = rainBlindModel();
  const { plans, report, violations } = await runAndScore(t, [baseRequest], {
    model,
    weather: rain(9, 13, 61),
  });
  assert.deepEqual(violations, []);
  assert.equal(report[0].plannedBy, 'model');
  assert.ok(outdoor.has(plans[0].stops[0].place));
  assert.ok(plans[0].stops[0].start >= '13:00');
  assert.equal(model.seen.repairs, 0);
});

test('60 percent is still dry enough to keep the hour the model chose', async (t) => {
  const { plans, violations } = await runAndScore(t, [baseRequest], {
    model: rainBlindModel(),
    weather: rain(0, 24, 60),
  });
  assert.deepEqual(violations, []);
  assert.equal(plans[0].stops[0].start, '10:00');
});

test('on a day of rain the model is offered no outdoor place', async (t) => {
  const model = rainBlindModel();
  const { report, violations } = await runAndScore(t, [baseRequest], {
    model,
    weather: rain(0, 24, 90),
  });
  assert.ok(model.seen.offered.length >= 8);
  assert.deepEqual(
    model.seen.offered.filter((id) => outdoor.has(id)),
    [],
  );
  assert.deepEqual(violations, []);
  assert.equal(report[0].plannedBy, 'model');
});

test('missing and fractional rain figures do not stop the run', async (t) => {
  const { plans, violations } = await runAndScore(
    t,
    [baseRequest, { ...baseRequest, id: 'x02' }],
    {
      model: rainBlindModel(),
      weather: (days) => {
        // Outside the requested hours the eval allows a missing figure.
        days['2026-12-14'].rain[2] = null;
        days['2026-12-14'].rain[9] = 60.4;
        days['2026-12-14'].rain[10] = 60.4;
      },
    },
  );
  assert.ok(plans.every(({ stops }) => stops.length));
  assert.deepEqual(violations, []);
});

test('an hour without a rain figure is wet, not dry', () => {
  const figures = Array(24).fill(10);
  figures[2] = null;
  figures[9] = 60.4;
  const weather = toInternalWeather(
    { days: { '2026-12-14': { rain: figures } } },
    '2026-12-14',
  );
  const wetHours = wetHoursOf(weather, '2026-12-14');
  assert.deepEqual([...(wetHours('2026-12-14') ?? [])], [2, 9]);
  // No forecast that far ahead: outdoor places cannot be checked at all.
  assert.equal(wetHours('2026-12-21'), null);
});

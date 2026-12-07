import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, placeReader, hasRule } from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';

test('opening hours include the opening instant and allow departure at closing', async () => {
  const plan = createMockPlan();
  const day = plan.days[0];
  day.startMinute = 450;
  day.stops[0].startMinute = 480;
  day.stops[0].endMinute = 720;
  const { validate } = setup();
  assert.equal((await validate(plan, mockSession)).valid, true);
  day.stops[0].endMinute = 721;
  hasRule(await validate(plan, mockSession), 'opening-hours');
});

test('a stop cannot span a midday closure or occur on a closed weekday', async () => {
  const plan = createMockPlan();
  plan.days[0].stops[0].startMinute = 700;
  plan.days[0].stops[0].endMinute = 850;
  hasRule(await setup().validate(plan, mockSession), 'opening-hours');
  plan.days[0].date = '2026-12-06'; // Sunday; mock place 2 is closed.
  Object.assign(plan.days[0].stops[0], {
    placeId: 'mock-place-2',
    startMinute: 510,
    endMinute: 570,
    items: [],
  });
  hasRule(await setup().validate(plan, mockSession), 'opening-hours');
});

test('non-positive stop duration is rejected instead of passing an empty interval', async () => {
  for (const endMinute of [510, 509]) {
    const plan = createMockPlan();
    plan.days[0].stops[0].endMinute = endMinute;
    hasRule(await setup().validate(plan, mockSession), 'opening-hours');
  }
});

/** @type {[string, number][]} */
const overnightDates = [
  ['2026-12-02', 2],
  ['2026-12-07', 7],
];

for (const [date, weekday] of overnightDates) {
  test(`overnight hours use the previous opening weekday for ${date}`, async () => {
    const reader = await placeReader((place) => {
      place.openingHours.forEach((day) => {
        day.intervals = [];
      });
      place.openingHours[weekday - 1].intervals = [
        { startMinute: 1020, endMinute: 1560 },
      ];
    });
    const plan = createMockPlan();
    Object.assign(plan.days[0], { date, startMinute: 0, endMinute: 180 });
    Object.assign(plan.days[0].stops[0], { startMinute: 60, endMinute: 120 });
    const { validate } = setup({ reader });
    assert.equal((await validate(plan, mockSession)).valid, true);
    plan.days[0].stops[0].endMinute = 121;
    hasRule(await validate(plan, mockSession), 'opening-hours');
    Object.assign(plan.days[0].stops[0], { startMinute: 120, endMinute: 150 });
    hasRule(await validate(plan, mockSession), 'opening-hours');
  });
}

test('touching overnight/current-day intervals form one continuous opening', async () => {
  const reader = await placeReader((place) => {
    place.openingHours[0].intervals = [{ startMinute: 1020, endMinute: 1560 }];
    place.openingHours[1].intervals = [{ startMinute: 120, endMinute: 600 }];
  });
  const plan = createMockPlan();
  Object.assign(plan.days[0], {
    date: '2026-12-01',
    startMinute: 0,
    endMinute: 700,
  }); // Tuesday; Monday carries over.
  Object.assign(plan.days[0].stops[0], { startMinute: 60, endMinute: 180 });
  assert.equal(
    (await setup({ reader }).validate(plan, mockSession)).valid,
    true,
  );
});

test('malformed/absent opening hours cannot validate a stop', async () => {
  for (const mutate of [
    (place) => {
      place.openingHours = [];
    },
    (place) => {
      place.openingHours[0].weekday = 7;
    },
    (place) => {
      place.openingHours[0].intervals[0].endMinute = 479;
    },
    (place) => {
      place.openingHours[0].intervals[0].endMinute = 2881;
    },
  ]) {
    const reader = await placeReader(mutate);
    hasRule(
      await setup({ reader }).validate(createMockPlan(), mockSession),
      'opening-hours',
    );
  }
});

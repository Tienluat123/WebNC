import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, hasRule, everyoneChooses } from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { DataReaderError } from '../../src/data/reader.js';

test('travel from the starting point accepts exactly the matrix duration and rejects one minute less', async () => {
  const plan = createMockPlan();
  const { validate, dataReader } = setup();
  const travel = await dataReader.getTravelTime('mock-start', 'mock-place-1');
  plan.days[0].stops[0].startMinute = 480 + travel;
  assert.equal((await validate(plan, mockSession)).valid, true);
  plan.days[0].stops[0].startMinute--;
  hasRule(await validate(plan, mockSession), 'travel-gap');
});

test('travel uses directed consecutive legs and counts the previous stop end', async () => {
  const calls = [];
  const { validate } = setup({
    reader: {
      getTravelTime: async (from, to) => {
        calls.push([from, to]);
        return from === 'mock-place-1' && to === 'mock-place-2' ? 11 : 17;
      },
    },
  });
  const plan = createMockPlan();
  plan.days[0].stops.push({
    placeId: 'mock-place-2',
    startMinute: 581,
    endMinute: 640,
    items: everyoneChooses('mock-place-2'),
  });
  assert.equal((await validate(plan, mockSession)).valid, true);
  assert.deepEqual(calls, [
    ['mock-start', 'mock-place-1'],
    ['mock-place-1', 'mock-place-2'],
  ]);
  plan.days[0].stops[1].startMinute = 580;
  hasRule(await validate(plan, mockSession), 'travel-gap');
});

test('overlapping stops, daily-window escapes, non-positive day windows and duplicate/reversed dates are rejected', async () => {
  for (const mutate of [
    (plan) => {
      plan.days[0].stops.push({
        ...plan.days[0].stops[0],
        startMinute: 540,
        endMinute: 600,
      });
    },
    (plan) => {
      plan.days[0].startMinute = 550;
    },
    (plan) => {
      plan.days[0].endMinute = 550;
    },
    (plan) => {
      plan.days[0].endMinute = plan.days[0].startMinute;
    },
    (plan) => {
      plan.days.push(structuredClone(plan.days[0]));
    },
    (plan) => {
      const day = structuredClone(plan.days[0]);
      day.date = '2026-11-30';
      plan.days.push(day);
    },
  ]) {
    const plan = createMockPlan();
    mutate(plan);
    hasRule(await setup().validate(plan, mockSession), 'travel-gap');
  }
});

test('missing matrix entries fail travel rather than defaulting to zero', async () => {
  const reader = {
    getTravelTime: async () => {
      throw new DataReaderError('TRAVEL_TIME_NOT_FOUND');
    },
  };
  hasRule(
    await setup({ reader }).validate(createMockPlan(), mockSession),
    'travel-gap',
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { keepDayFrame } from '../../src/tools/day-frame.js';

const days = [
  {
    date: '2026-12-24',
    startPlaceId: 'p016',
    startMinute: 540,
    endMinute: 1020,
  },
];
const stop = {
  placeId: 'p014',
  startMinute: 600,
  endMinute: 660,
  items: [{ memberRef: 'me', itemId: 'p014-m1', quantity: 1 }],
};
const planFrom = (startPlaceId, stops = [stop]) => ({
  plan: { days: [{ ...days[0], startPlaceId, stops }] },
});

test('validate_plan rejects a plan whose starting place differs from the request', async () => {
  let reached = 0;
  const tools = keepDayFrame(
    {
      validate_plan: async () => {
        reached += 1;
        return { valid: true, violations: [] };
      },
    },
    days,
  );
  const moved = await tools.validate_plan(planFrom('p014'));
  assert.equal(moved.valid, false);
  assert.equal(moved.violations[0].rule, 'existence');
  assert.equal(reached, 0);
  assert.equal((await tools.validate_plan(planFrom('p016'))).valid, true);
  assert.equal(reached, 1);
});

test('validate_plan rejects a plan that drops a pinned place', async () => {
  const tools = keepDayFrame(
    { validate_plan: async () => ({ valid: true, violations: [] }) },
    days,
    ['p020'],
  );
  assert.equal((await tools.validate_plan(planFrom('p016'))).valid, false);
});

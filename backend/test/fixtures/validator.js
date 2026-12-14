import assert from 'node:assert/strict';
import { createPlanValidator } from '../../src/validator/index.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { parseToolResult } from '../../src/contracts/validate.js';

export const now = () => Date.parse('2026-12-01T10:00:00+07:00');
/** @returns {import('../../src/contracts/types.ts').Cost} */
export const costFor = (amount = 10000) => ({
  currency: 'VND',
  totalVnd: amount * 4,
  perMember: [1, 2, 3, 4].map((i) => ({
    memberRef: `member-${i}`,
    amountVnd: amount,
  })),
});

/** @param {{
 * reader?: Partial<import('../../src/contracts/types.ts').DataReader>,
 * computeCost?: Parameters<typeof createPlanValidator>[0]['computeCost'],
 * clock?: () => number
 * }} options */
export function setup({
  reader = {},
  computeCost = () => costFor(),
  clock = now,
} = {}) {
  const dataReader = { ...createMockDataReader(), ...reader };
  return {
    dataReader,
    validate: createPlanValidator({ dataReader, computeCost, now: clock }),
  };
}

export async function placeReader(mutate, index = 1) {
  const base = createMockDataReader();
  const place = await base.getPlace(`mock-place-${index}`);
  mutate(place);
  return { getPlace: async () => structuredClone(place) };
}

export function hasRule(result, rule) {
  assert.equal(result.valid, false);
  assert.ok(result.violations.some((violation) => violation.rule === rule));
  parseToolResult('validate_plan', result);
}

/** @param {{ start?: number, end?: number, date?: string,
 * mutate?: (forecast: import('../../src/contracts/types.ts').Weather) => void,
 * clock?: () => number }} options */
export async function validateRain({
  start = 840,
  end = 900,
  date = '2026-12-01',
  mutate = () => {},
  clock = now,
} = {}) {
  const plan = createMockPlan();
  const stop = plan.days[0].stops[0];
  plan.days[0].date = date;
  stop.placeId = 'mock-place-3';
  stop.items = everyoneChooses('mock-place-3');
  stop.startMinute = start;
  stop.endMinute = end;
  const base = createMockDataReader();
  const forecast = await base.getWeather(date);
  mutate(forecast);
  const { validate } = setup({
    reader: { getWeather: async () => forecast },
    clock,
  });
  return validate(plan, mockSession);
}

/** Each member chooses the place's first item: a complete stop under the eval's
 * NO_ITEM rule, for tests that check another rule.
 * @param {string} placeId @param {string[]} [memberRefs] */
export function everyoneChooses(
  placeId,
  memberRefs = ['member-1', 'member-2', 'member-3', 'member-4'],
) {
  return memberRefs.map((memberRef) => ({
    memberRef,
    itemId: `${placeId}-item-1`,
    quantity: 1,
  }));
}

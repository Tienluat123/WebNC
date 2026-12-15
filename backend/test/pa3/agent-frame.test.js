import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createClassDataReader,
  CLASS_DATA_DIR,
} from '../../src/data/class-dataset.js';
import { placeFrameWithinHours } from '../../src/agent/schedule-frame.js';

test('greedy frame placement respects the real museum lunch closure and preserves visits/allocations', async () => {
  const reader = createClassDataReader(CLASS_DATA_DIR);
  const places = await reader.listPlaces();
  const plan = {
    days: [
      {
        date: '2026-12-09',
        startPlaceId: 'p013',
        startMinute: 540,
        endMinute: 1080,
        stops: [
          {
            placeId: 'p001',
            startMinute: 540,
            endMinute: 660,
            items: [{ memberRef: 'member-1', itemId: 'p001-m1', quantity: 1 }],
          },
          { placeId: 'p002', startMinute: 660, endMinute: 750, items: [] },
        ],
      },
    ],
  };
  const original = structuredClone(plan);
  let calls = 0;
  const result = await placeFrameWithinHours(plan, {
    toolLog: [{ name: 'search_places', result: { places } }],
    call: async (name, args) => {
      assert.equal(name, 'get_travel_time');
      calls++;
      return {
        minutes: await reader.getTravelTime(args.fromPlaceId, args.toPlaceId),
      };
    },
  });
  assert.equal(result.days[0].stops[1].startMinute, 780);
  assert.equal(result.days[0].stops[1].endMinute, 870);
  assert.deepEqual(result.days[0].stops[0].items, plan.days[0].stops[0].items);
  assert.deepEqual(plan, original);
  assert.equal(calls, 2);
});

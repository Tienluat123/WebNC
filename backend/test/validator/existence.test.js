import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, placeReader, hasRule } from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';

test('unknown places/items, items from another place and unknown member aliases violate existence', async () => {
  const { validate } = setup({
    computeCost: () => assert.fail('Invalid references must not reach cost'),
  });
  for (const field of ['placeId', 'itemId', 'memberRef']) {
    const plan = createMockPlan();
    const stop = plan.days[0].stops[0];
    if (field === 'placeId') stop.placeId = 'not-a-place';
    else
      stop.items[0][field] =
        field === 'itemId' ? 'mock-place-2-item-1' : 'outsider';
    hasRule(await validate(plan, mockSession), 'existence');
  }
});

test('unchecked, incomplete and ambiguous place/menu data cannot pass existence', async () => {
  for (const mutate of [
    (place) => {
      place.checked = false;
    },
    (place) => {
      place.menu = [];
    },
    (place) => {
      place.menu[0].checked = false;
    },
    (place) => {
      place.menu[0].priceVnd = -1;
    },
    (place) => {
      place.menu[0].priceVnd = 1.5;
    },
    (place) => {
      delete place.ticketPriceVnd;
    },
    (place) => {
      place.menu.push({ ...place.menu[0] });
    },
  ]) {
    const reader = await placeReader(mutate);
    hasRule(
      await setup({ reader }).validate(createMockPlan(), mockSession),
      'existence',
    );
  }
});

test('reader output with one checked ticket/menu item is supported without changing class data', async () => {
  const reader = await placeReader((place) => {
    place.menu = [place.menu[0]];
  });
  assert.equal(
    (await setup({ reader }).validate(createMockPlan(), mockSession)).valid,
    true,
  );
});

test('every member must choose at least one item at every stop (eval NO_ITEM)', async () => {
  const { validate } = setup();
  const plan = createMockPlan();
  plan.days[0].stops[0].items = plan.days[0].stops[0].items.filter(
    (item) => item.memberRef !== 'member-4',
  );
  const result = await validate(plan, mockSession);
  hasRule(result, 'existence');
  assert.ok(
    result.violations.some((violation) =>
      /member-4.*at least one item/.test(violation.detail),
    ),
  );
});

test('a free item still counts as the member choosing something', async () => {
  const reader = await placeReader((place) => {
    place.menu[0].priceVnd = 0;
  });
  assert.equal(
    (await setup({ reader }).validate(createMockPlan(), mockSession)).valid,
    true,
  );
});

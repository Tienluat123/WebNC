import test from 'node:test';
import assert from 'node:assert/strict';
import { groupItems } from '../../../frontend/src/features/planner/review/group-items.ts';

const item = (memberRef, itemId, quantity = 1) => ({
  memberRef,
  itemId,
  quantity,
});

test('the same ticket for three members becomes one line of three', () => {
  assert.deepEqual(
    groupItems([
      item('m1', 'ticket'),
      item('m2', 'ticket'),
      item('m3', 'ticket'),
    ]),
    [
      {
        itemId: 'ticket',
        quantity: 3,
        members: [
          { memberRef: 'm1', quantity: 1 },
          { memberRef: 'm2', quantity: 1 },
          { memberRef: 'm3', quantity: 1 },
        ],
      },
    ],
  );
});

test('different choices keep every quantity and its member', () => {
  const items = [
    item('m1', 'pho', 2),
    item('m2', 'tea'),
    item('m2', 'pho'),
    item('m1', 'pho'),
    item('m3', 'cake', 4),
  ];
  const groups = groupItems(items);
  assert.deepEqual(
    groups.map(({ itemId, quantity }) => [itemId, quantity]),
    [
      ['pho', 4],
      ['tea', 1],
      ['cake', 4],
    ],
  );
  const count = (entries, memberRef, itemId) =>
    entries
      .filter((entry) => entry.memberRef === memberRef)
      .filter((entry) => entry.itemId === itemId)
      .reduce((sum, entry) => sum + entry.quantity, 0);
  const flat = groups.flatMap((group) =>
    group.members.map((member) => ({ ...member, itemId: group.itemId })),
  );
  for (const { memberRef, itemId } of items)
    assert.equal(
      count(flat, memberRef, itemId),
      count(items, memberRef, itemId),
    );
  assert.equal(flat.length, 4, 'one entry for each member and item');
});

test('a stop without items has no lines', () => {
  assert.deepEqual(groupItems([]), []);
});

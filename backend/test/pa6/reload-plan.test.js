import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startTab,
  withoutPlan,
  withPlan,
} from '../../../frontend/src/utils/links.ts';

const tabAfter = (search, stored, reloaded) =>
  startTab(new URLSearchParams(search), stored, reloaded);

test('an open plan is written to the address and read back after a reload', () => {
  const search = withPlan('', 'group 1', 'plan/1');
  const params = new URLSearchParams(search);
  assert.equal(params.get('group'), 'group 1');
  assert.equal(params.get('plan'), 'plan/1');
  assert.equal(tabAfter(search, 'planner', true), 'planner');
});

test('opening a plan replaces the last one and drops a used invitation token', () => {
  const params = new URLSearchParams(
    withPlan('?group=old&plan=old&token=secret&run=r1', 'new', 'p2'),
  );
  assert.deepEqual(
    [...params].sort(),
    [
      ['group', 'new'],
      ['plan', 'p2'],
      ['run', 'r1'],
    ].sort(),
  );
});

test('leaving a plan removes its link and keeps the other parameters', () => {
  assert.equal(withoutPlan('?group=g&plan=p'), '');
  assert.equal(withoutPlan('?group=g&plan=p&run=r1'), '?run=r1');
});

test('an invitation without a plan is left alone', () => {
  assert.equal(withoutPlan('?group=g&token=t'), '?group=g&token=t');
});

test('a reload stays on the tab in use even when a plan is open', () => {
  for (const tab of ['places', 'planner', 'groups', 'posts', 'observability'])
    assert.equal(tabAfter('?group=g&plan=p', tab, true), tab);
  assert.equal(
    tabAfter('?view=observability&group=g&plan=p', 'planner', true),
    'planner',
  );
});

test('a followed link opens its own page, whatever tab was used before', () => {
  assert.equal(tabAfter('?group=g&plan=p', 'groups', false), 'planner');
  assert.equal(tabAfter('?group=g&token=t', 'posts', false), 'groups');
  assert.equal(
    tabAfter('?view=observability&run=r', 'places', false),
    'observability',
  );
});

test('without a link, a new visit keeps the earlier behavior', () => {
  assert.equal(tabAfter('', 'groups', false), 'groups');
  assert.equal(tabAfter('', 'posts', false), 'posts');
  assert.equal(tabAfter('', null, false), 'places');
  assert.equal(tabAfter('', 'unknown', true), 'places');
});

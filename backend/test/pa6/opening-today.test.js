import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpenAt, weekdayAt } from '../../../frontend/src/utils/openNow.ts';

test('today follows the date in Ho Chi Minh City, Monday first', () => {
  // 2026-12-28 is a Monday; 17:00 UTC is midnight in UTC+7.
  assert.equal(weekdayAt(Date.parse('2026-12-28T03:00:00Z')), 1);
  assert.equal(weekdayAt(Date.parse('2026-12-28T16:59:59Z')), 1);
  assert.equal(weekdayAt(Date.parse('2026-12-28T17:00:00Z')), 2);
  assert.equal(weekdayAt(Date.parse('2027-01-03T03:00:00Z')), 7);
});

test('the marked day and the open badge agree', () => {
  const hours = Array.from({ length: 7 }, (_, index) => ({
    weekday: index + 1,
    intervals: index === 6 ? [{ startMinute: 480, endMinute: 1020 }] : [],
  }));
  const sunday = Date.parse('2027-01-03T03:00:00Z');
  assert.equal(weekdayAt(sunday), 7);
  assert.equal(isOpenAt(hours, sunday), true);
});

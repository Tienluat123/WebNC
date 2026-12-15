import test from 'node:test';
import assert from 'node:assert/strict';
import {
  eligibleCandidates,
  tripDates,
  MAX_TRIP_DAYS,
} from '../../src/plans/proposal.js';
import {
  lastTripDate,
  tripDays,
} from '../../../frontend/src/features/planner/candidates/eligibility.ts';

// 2026-12-14 is a Monday (weekday 1), 2026-12-15 a Tuesday (weekday 2).
const openOn = (...weekdays) =>
  Array.from({ length: 7 }, (_, index) => ({
    weekday: index + 1,
    intervals: weekdays.includes(index + 1)
      ? [{ startMinute: 480, endMinute: 1200 }]
      : [],
  }));
const place = (id, type, ...weekdays) => ({
  id,
  type,
  checked: true,
  ticketPriceVnd: 0,
  menu: [{ id: `${id}-m1` }],
  openingHours: openOn(...weekdays),
});
const reader = (places) =>
  /** @type {any} */ ({ listPlaces: async () => places });
const frame = { startMinute: 540, endMinute: 1080, startPlaceId: 'start' };

test('tripDates is one day, or every day from date to endDate', () => {
  assert.deepEqual(tripDates({ date: '2026-12-14' }), ['2026-12-14']);
  assert.deepEqual(tripDates({ date: '2026-12-14', endDate: '2026-12-14' }), [
    '2026-12-14',
  ]);
  assert.deepEqual(tripDates({ date: '2026-12-30', endDate: '2027-01-02' }), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ]);
  assert.equal(
    tripDates({ date: '2026-12-14', endDate: '2026-12-20' }).length,
    MAX_TRIP_DAYS,
  );
});

test('tripDates refuses an end before the start and a trip over seven days', () => {
  for (const endDate of ['2026-12-13', '2026-12-21'])
    assert.throws(
      () => tripDates({ date: '2026-12-14', endDate }),
      (/** @type {any} */ error) =>
        error.body.status === 422 &&
        error.body.type === '/problems/plan-invalid',
    );
});

test('a place is a candidate when it is open on any day of the trip', async () => {
  const places = [
    ...Array.from({ length: 5 }, (_, i) => place(`mon${i}`, 'a', 1)),
    ...Array.from({ length: 5 }, (_, i) => place(`tue${i}`, 'b', 2)),
  ];
  const request = { date: '2026-12-14', ...frame };
  const ids = async (extra) =>
    (await eligibleCandidates(reader(places), { ...request, ...extra })).map(
      (p) => p.id,
    );
  // One day: only the five open that Monday, too few to propose.
  await assert.rejects(
    ids({}),
    (/** @type {any} */ error) => error.body.status === 422,
  );
  // Two days: the ten together.
  assert.equal((await ids({ endDate: '2026-12-15' })).length, 10);
});

test('places open on more of the days come first', async () => {
  const places = [
    ...Array.from({ length: 7 }, (_, i) => place(`mon${i}`, 'a', 1)),
    ...Array.from({ length: 3 }, (_, i) => place(`both${i}`, 'a', 1, 2)),
  ];
  const [first] = await eligibleCandidates(reader(places), {
    date: '2026-12-14',
    endDate: '2026-12-15',
    ...frame,
  });
  assert.match(first.id, /^both/);
});

test('a one-day request keeps its old behaviour', async () => {
  const places = Array.from({ length: 9 }, (_, i) => place(`p${i}`, 'a', 1, 2));
  const shortlist = await eligibleCandidates(reader(places), {
    date: '2026-12-14',
    ...frame,
  });
  assert.equal(shortlist.length, 9);
});

test('the web app schedules every day of the request, not only the first', () => {
  assert.deepEqual(
    tripDays({ date: '2026-12-19', endDate: '2026-12-20', ...frame }),
    ['2026-12-19', '2026-12-20'].map((date) => ({ date, ...frame })),
  );
  assert.deepEqual(tripDays({ date: '2026-12-19', ...frame }), [
    { date: '2026-12-19', ...frame },
  ]);
});

test('a cleared start date gives no last allowed date instead of throwing', () => {
  assert.equal(lastTripDate(''), undefined);
  assert.equal(lastTripDate('2026-12-30'), '2027-01-05');
});

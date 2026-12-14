import test from 'node:test';
import assert from 'node:assert/strict';
import {
  retimeDay,
  locateViolation,
  openingOnDate,
} from '../../../frontend/src/features/planner/schedule/retime.ts';

const allWeek = (intervals) =>
  Array.from({ length: 7 }, (_, i) => ({ weekday: i + 1, intervals }));
const place = (intervals = [{ startMinute: 0, endMinute: 1440 }]) => ({
  name: 'Synthetic place',
  openingHours: allWeek(intervals),
});
const stop = (placeId, startMinute, endMinute) => ({
  placeId,
  startMinute,
  endMinute,
  items: [],
});
const day = (stops) => ({
  date: '2026-12-07',
  startPlaceId: 'home',
  startMinute: 540,
  endMinute: 1080,
  stops,
});

test('retimeDay keeps order and durations and adds travel between stops', () => {
  const result = retimeDay(
    day([stop('b', 900, 960), stop('a', 540, 570)]),
    [10, 25],
    { a: place(), b: place() },
  );
  assert.deepEqual(result.stops, [stop('b', 550, 610), stop('a', 635, 665)]);
});

test('retimeDay waits for the next opening interval', () => {
  const lunchBreak = [
    { startMinute: 450, endMinute: 570 },
    { startMinute: 810, endMinute: 1020 },
  ];
  const result = retimeDay(day([stop('a', 600, 660)]), [15], {
    a: place(lunchBreak),
  });
  assert.deepEqual(result.stops, [stop('a', 810, 870)]);
});

test('retimeDay names the stop that no longer fits or has no travel time', () => {
  const late = retimeDay(day([stop('a', 540, 1070)]), [30], { a: place() });
  assert.match(late.error, /Điểm 1/);
  const unknown = retimeDay(day([stop('a', 540, 600)]), [null], { a: place() });
  assert.match(unknown.error, /di chuyển/);
});

test('locateViolation translates the label and returns the position', () => {
  assert.deepEqual(
    locateViolation(
      'Day 2, stop 3: the gap is shorter than the required travel time.',
    ),
    {
      day: 1,
      stop: 2,
      text: 'Ngày 2, điểm 3: khoảng nghỉ ngắn hơn thời gian di chuyển.',
    },
  );
  assert.deepEqual(locateViolation('Something else.'), {
    text: 'Something else.',
  });
});

test('opening hours are shown for the trip date and say when a stop is outside them', () => {
  const split = [
    {
      weekday: 6,
      intervals: [
        { startMinute: 480, endMinute: 690 },
        { startMinute: 810, endMinute: 1020 },
      ],
    },
    { weekday: 7, intervals: [] },
  ];
  // 2026-12-19 is a Saturday, 2026-12-20 a Sunday.
  assert.deepEqual(openingOnDate(split, '2026-12-19', 540, 600), {
    text: 'Mở cửa 08:00–11:30, 13:30–17:00',
    fits: true,
  });
  assert.equal(openingOnDate(split, '2026-12-19', 660, 720).fits, false);
  assert.deepEqual(openingOnDate(split, '2026-12-20', 540, 600), {
    text: 'Đóng cửa cả ngày',
    fits: false,
  });
  const late = [
    { weekday: 6, intervals: [{ startMinute: 1140, endMinute: 1440 }] },
  ];
  assert.equal(
    openingOnDate(late, '2026-12-19', 1200, 1260).text,
    'Mở cửa 19:00–24:00',
  );
});

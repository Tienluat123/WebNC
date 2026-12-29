import test from 'node:test';
import assert from 'node:assert/strict';
import { nextChangeText } from '../../../frontend/src/utils/openNow.ts';
import { directionsUrl } from '../../../frontend/src/utils/links.ts';

/** Seven days from Monday; each entry lists [start, end] minutes. */
const week = (...days) =>
  days.map((intervals, index) => ({
    weekday: index + 1,
    intervals: intervals.map(([startMinute, endMinute]) => ({
      startMinute,
      endMinute,
    })),
  }));
const every = (...intervals) => week(...Array(7).fill(intervals));
/** Local time in Ho Chi Minh City; 2026-12-28 is a Monday. */
const at = (day, time) => Date.parse(`2026-12-${day}T${time}:00+07:00`);

test('an open place says when it closes', () => {
  const hours = every([450, 1050]);
  assert.equal(nextChangeText(hours, at(28, '07:30')), 'Đóng lúc 17:30');
  assert.equal(nextChangeText(hours, at(28, '17:29')), 'Đóng lúc 17:30');
});

test('a closed place says when it opens again', () => {
  const hours = every([480, 660], [840, 960]);
  assert.equal(nextChangeText(hours, at(28, '06:00')), 'Mở lại lúc 08:00');
  assert.equal(nextChangeText(hours, at(28, '11:00')), 'Mở lại lúc 14:00');
  assert.equal(
    nextChangeText(hours, at(28, '16:00')),
    'Mở lại lúc 08:00 ngày mai',
  );
});

test('closed days are skipped and the opening day is named', () => {
  const weekdays = week(...Array(5).fill([[480, 1020]]), [], []);
  // Friday 1 January after closing: the next opening is Monday.
  assert.equal(
    nextChangeText(weekdays, Date.parse('2027-01-01T18:00:00+07:00')),
    'Mở lại lúc 08:00 Thứ 2',
  );
  const mondayOnly = week([[480, 1020]], [], [], [], [], [], []);
  assert.equal(
    nextChangeText(mondayOnly, at(28, '18:00')),
    'Mở lại lúc 08:00 Thứ 2 tuần sau',
  );
});

test('hours past midnight belong to the day before', () => {
  const bar = every([1080, 1560]);
  assert.equal(nextChangeText(bar, at(28, '23:00')), 'Đóng lúc 02:00 ngày mai');
  assert.equal(nextChangeText(bar, at(28, '01:00')), 'Đóng lúc 02:00');
  assert.equal(nextChangeText(bar, at(28, '02:00')), 'Mở lại lúc 18:00');
});

test('midnight closing, all-day opening and no hours', () => {
  assert.equal(
    nextChangeText(every([600, 1440]), at(28, '12:00')),
    'Đóng lúc 24:00',
  );
  assert.equal(nextChangeText(every([0, 1440]), at(28, '12:00')), 'Mở cả ngày');
  assert.equal(nextChangeText(every(), at(28, '12:00')), null);
});

test('directions use exact coordinates, or the address when they are rough', () => {
  const place = { name: 'Bảo tàng A', address: '28 Võ Văn Tần, Quận 3' };
  const location = { latitude: 10.7795, longitude: 106.692 };
  const target = (precision, address = place.address) => {
    const url = new URL(
      directionsUrl({
        ...place,
        address,
        location: { ...location, precision },
      }),
    );
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
    assert.equal(url.searchParams.get('api'), '1');
    return url.searchParams.get('destination');
  };
  assert.equal(target('poi'), '10.7795,106.692');
  assert.equal(target('street'), 'Bảo tàng A, 28 Võ Văn Tần, Quận 3');
  assert.equal(directionsUrl({ name: 'B' }), null);
});

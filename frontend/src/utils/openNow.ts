import type { OpeningDay } from '../api/places';

const localTime = (instant: number) => new Date(instant + 7 * 60 * 60 * 1000);

/** Today in Ho Chi Minh City (UTC+7): 1 is Monday, 7 is Sunday. */
export function weekdayAt(instant = Date.now()) {
  return ((localTime(instant).getUTCDay() + 6) % 7) + 1;
}

/** Whether a place is open at this moment in Ho Chi Minh City (UTC+7),
 * including hours carried over from the previous day. */
export function isOpenAt(hours: OpeningDay[], instant = Date.now()) {
  const local = localTime(instant);
  const weekday = weekdayAt(instant) - 1;
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const covers = (index: number, at: number) =>
    hours[index]?.intervals.some(
      (value) => value.startMinute <= at && at < value.endMinute,
    ) ?? false;
  return covers(weekday, minute) || covers((weekday + 6) % 7, minute + 1440);
}

const DAY = 1440;
const DAY_NAMES = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
];

/** When an open place closes, or a closed one opens again. */
export function nextChangeText(hours: OpeningDay[], instant = Date.now()) {
  const local = localTime(instant);
  const today = weekdayAt(instant) - 1;
  const now = local.getUTCHours() * 60 + local.getUTCMinutes();
  // Minutes from midnight today, from yesterday's late hours to next week.
  const spans: { start: number; end: number }[] = [];
  for (let day = -1; day <= 8; day += 1)
    for (const value of hours[(today + day + 7) % 7]?.intervals ?? [])
      spans.push({
        start: day * DAY + value.startMinute,
        end: day * DAY + value.endMinute,
      });
  spans.sort((a, b) => a.start - b.start);

  const describe = (at: number, closing: boolean) => {
    // Closing at midnight reads as 24:00 of the same day, as in the table.
    const day = Math.floor((closing ? at - 1 : at) / DAY);
    const shown = at - day * DAY;
    const time = `${String(Math.floor(shown / 60)).padStart(2, '0')}:${String(shown % 60).padStart(2, '0')}`;
    if (day <= 0) return time;
    if (day === 1) return `${time} ngày mai`;
    return `${time} ${DAY_NAMES[(today + day) % 7]}${day >= 7 ? ' tuần sau' : ''}`;
  };

  const current = spans.filter(({ start, end }) => start <= now && now < end);
  if (current.length) {
    let end = Math.max(...current.map((span) => span.end));
    // Hours that touch, such as 24:00 and 00:00, are one opening.
    for (const span of spans)
      if (span.start <= end && span.end > end) end = span.end;
    return end >= 7 * DAY ? 'Mở cả ngày' : `Đóng lúc ${describe(end, true)}`;
  }
  const next = spans.find(({ start }) => start > now);
  return next ? `Mở lại lúc ${describe(next.start, false)}` : null;
}

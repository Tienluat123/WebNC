import type { OpeningDay } from '../api/places';

/** Whether a place is open at this moment in Ho Chi Minh City (UTC+7),
 * including hours carried over from the previous day. */
export function isOpenAt(hours: OpeningDay[], instant = Date.now()) {
  const local = new Date(instant + 7 * 60 * 60 * 1000);
  const weekday = (local.getUTCDay() + 6) % 7;
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const covers = (index: number, at: number) =>
    hours[index]?.intervals.some(
      (value) => value.startMinute <= at && at < value.endMinute,
    ) ?? false;
  return covers(weekday, minute) || covers((weekday + 6) % 7, minute + 1440);
}

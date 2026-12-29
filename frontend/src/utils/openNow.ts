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

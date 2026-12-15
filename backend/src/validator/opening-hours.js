import { MINUTES_PER_DAY, dateNumber } from './time.js';

/** @param {import('../contracts/types.ts').OpeningDay[]} hours */
export function usableHours(hours) {
  return (
    Array.isArray(hours) &&
    hours.length === 7 &&
    hours.every(
      (day, index) =>
        day?.weekday === index + 1 &&
        Array.isArray(day.intervals) &&
        day.intervals.every(
          (interval) =>
            Number.isInteger(interval?.startMinute) &&
            interval.startMinute >= 0 &&
            interval.startMinute < MINUTES_PER_DAY &&
            Number.isInteger(interval.endMinute) &&
            interval.endMinute > interval.startMinute &&
            interval.endMinute <= 2 * MINUTES_PER_DAY,
        ),
    )
  );
}

/**
 * Opening intervals belong to the weekday on which they start. Merge touching
 * intervals so an all-night opening and the next day's opening remain continuous.
 * @param {import('../contracts/types.ts').OpeningDay[]} hours
 * @param {string} date @param {number} start @param {number} end
 */
function withinOpeningHours(hours, date, start, end) {
  if (!usableHours(hours)) return false;
  const weekday = (new Date(dateNumber(date)).getUTCDay() + 6) % 7;
  const intervals = [
    ...hours[(weekday + 6) % 7].intervals.map((interval) => ({
      start: interval.startMinute - MINUTES_PER_DAY,
      end: interval.endMinute - MINUTES_PER_DAY,
    })),
    ...hours[weekday].intervals.map((interval) => ({
      start: interval.startMinute,
      end: interval.endMinute,
    })),
  ].sort((a, b) => a.start - b.start);
  let coveredUntil = start;
  for (const interval of intervals) {
    if (interval.start > coveredUntil) break;
    coveredUntil = Math.max(coveredUntil, interval.end);
    if (coveredUntil >= end) return true;
  }
  return false;
}

/** @param {import('../contracts/types.ts').Plan['days'][number]['stops'][number]} stop
 * @param {import('../contracts/types.ts').Place | null} place
 * @param {string} date @param {string} label
 * @returns {import('../contracts/types.ts').ValidationResult['violations']} */
export function checkOpeningHours(stop, place, date, label) {
  if (stop.startMinute >= stop.endMinute)
    return [
      {
        rule: 'opening-hours',
        detail: `${label}: stop duration must be positive.`,
      },
    ];
  if (
    place &&
    !withinOpeningHours(
      place.openingHours,
      date,
      stop.startMinute,
      stop.endMinute,
    )
  )
    return [
      {
        rule: 'opening-hours',
        detail: `${label}: stop is not fully within opening hours.`,
      },
    ];
  return [];
}

import { ValidatorDependencyError } from './errors.js';
import { dateNumber } from './time.js';

/** @param {import('../contracts/types.ts').Plan['days'][number]} day
 * @param {number} previousDate @param {string} label
 * @returns {import('../contracts/types.ts').ValidationResult['violations']} */
export function checkDayWindow(day, previousDate, label) {
  /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
  const violations = [];
  if (dateNumber(day.date) <= previousDate)
    violations.push({
      rule: 'travel-gap',
      detail: `${label}: dates must be unique and increasing.`,
    });
  if (day.startMinute >= day.endMinute)
    violations.push({
      rule: 'travel-gap',
      detail: `${label}: the daily time window must be positive.`,
    });
  return violations;
}

/** @param {import('../contracts/types.ts').DataReader} reader
 * @param {import('../contracts/types.ts').Plan['days'][number]} day
 * @param {import('../contracts/types.ts').Plan['days'][number]['stops'][number]} stop
 * @param {string} fromPlaceId @param {number} previousEnd @param {string} label
 * @returns {Promise<import('../contracts/types.ts').ValidationResult['violations']>} */
export async function checkTravelGap(
  reader,
  day,
  stop,
  fromPlaceId,
  previousEnd,
  label,
) {
  /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
  const violations = [];
  if (stop.startMinute < day.startMinute || stop.endMinute > day.endMinute)
    violations.push({
      rule: 'travel-gap',
      detail: `${label}: stop is outside the daily time window.`,
    });
  let travel;
  try {
    travel = await reader.getTravelTime(fromPlaceId, stop.placeId);
  } catch (error) {
    if (error?.code !== 'TRAVEL_TIME_NOT_FOUND')
      throw new ValidatorDependencyError('travel');
  }
  if (travel === undefined)
    violations.push({
      rule: 'travel-gap',
      detail: `${label}: travel time is unavailable for this leg.`,
    });
  else if (!Number.isSafeInteger(travel) || travel < 0)
    throw new ValidatorDependencyError('travel');
  else if (stop.startMinute - previousEnd < travel)
    violations.push({
      rule: 'travel-gap',
      detail: `${label}: the gap is shorter than the required travel time.`,
    });
  return violations;
}

import {
  parsePlan,
  parseSession,
  parseToolResult,
} from '../contracts/validate.js';
import { checkExistence, readGroup, readPlace } from './existence.js';
import { checkOpeningHours } from './opening-hours.js';
import { checkDayWindow, checkTravelGap } from './travel-gap.js';
import { checkBudget } from './budget.js';
import { checkRain } from './rain.js';
import { dateNumber } from './time.js';

export { ValidatorDependencyError } from './errors.js';

/** Shared entry point for validate_plan and the final Save gate.
 * @param {{
 * dataReader: import('../contracts/types.ts').DataReader,
 * computeCost: import('./budget.js').ComputeCost,
 * now?: () => number
 * }} options */
export function createPlanValidator({
  dataReader,
  computeCost,
  now = Date.now,
}) {
  if (
    !dataReader ||
    ['getPlace', 'getGroup', 'getTravelTime', 'getWeather'].some(
      (name) => typeof dataReader[name] !== 'function',
    ) ||
    typeof computeCost !== 'function' ||
    typeof now !== 'function'
  )
    throw new TypeError(
      'A data reader, backend cost function and clock are required.',
    );

  /** @param {unknown} input @param {import('../contracts/types.ts').SessionContext} context */
  return async function validatePlan(input, context) {
    // 1. Check the boundary and snapshot inputs before any asynchronous work.
    const plan = structuredClone(parsePlan(input));
    const session = structuredClone(parseSession(context));
    const time = now();
    if (!Number.isSafeInteger(time) || time < 0)
      throw new TypeError(
        'The validation clock must return epoch milliseconds.',
      );

    // 2. Read the authenticated group. Caches live only for this invocation.
    const group = await readGroup(dataReader, session);
    const memberRefs = new Set(group.members.map((member) => member.memberRef));
    /** @type {Map<string, import('../contracts/types.ts').Place | null>} */
    const places = new Map();
    /** @type {Map<string, import('../contracts/types.ts').Weather | null>} */
    const forecasts = new Map();
    /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
    const violations = [];
    let previousDate = -Infinity;

    // 3. Check each day's window, then each stop and directed travel leg.
    for (const [dayIndex, day] of plan.days.entries()) {
      const dayLabel = `Day ${dayIndex + 1}`;
      violations.push(...checkDayWindow(day, previousDate, dayLabel));
      previousDate = dateNumber(day.date);
      let previousPlaceId = day.startPlaceId;
      let previousEnd = day.startMinute;
      for (const [stopIndex, stop] of day.stops.entries()) {
        const label = `${dayLabel}, stop ${stopIndex + 1}`;
        if (!places.has(stop.placeId))
          places.set(stop.placeId, await readPlace(dataReader, stop.placeId));
        const place = places.get(stop.placeId);
        violations.push(...checkExistence(stop, place, memberRefs, label));
        violations.push(...checkOpeningHours(stop, place, day.date, label));
        violations.push(
          ...(await checkTravelGap(
            dataReader,
            day,
            stop,
            previousPlaceId,
            previousEnd,
            label,
          )),
        );
        violations.push(
          ...(await checkRain({
            dataReader,
            forecasts,
            stop,
            place,
            date: day.date,
            time,
            label,
          })),
        );
        previousPlaceId = stop.placeId;
        previousEnd = stop.endMinute;
      }
    }

    // 4. Only valid references may reach the backend cost function.
    if (!violations.some(({ rule }) => rule === 'existence'))
      violations.push(
        ...(await checkBudget(plan, session, group, computeCost)),
      );

    // 5. Enforce the shared tool-result schema before returning.
    return parseToolResult('validate_plan', {
      valid: violations.length === 0,
      violations,
    });
  };
}

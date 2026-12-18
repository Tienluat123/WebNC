import {
  parsePlan,
  parseSession,
  parseToolArgs,
  parseToolResult,
} from '../contracts/validate.js';
import { calculatePlanCost } from '../cost/index.js';
import { createPlanValidator } from '../validator/index.js';
import { withForecastSnapshot } from '../data/weather.js';

/** @param {string} code @param {string} message */
export class ToolDataError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ToolDataError';
    this.code = code;
  }
}

/** @param {import('../contracts/types.ts').Place} place @param {string} date @param {number} minute */
function isOpenAt(place, date, minute) {
  const value = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekday = value === 0 ? 7 : value;
  const day = place.openingHours.find(
    ({ weekday: dayOfWeek }) => dayOfWeek === weekday,
  );
  return Boolean(
    day?.intervals.some(
      ({ startMinute, endMinute }) =>
        startMinute <= minute && minute < endMinute,
    ),
  );
}

/** @param {import('../contracts/types.ts').Place} place */
function publicPlace(place) {
  const summary =
    /** @type {import('../contracts/types.ts').Place & { description?: string }} */ (
      structuredClone(place)
    );
  delete summary.menu;
  delete summary.description;
  return summary;
}

/**
 * Create the seven backend tools for an authenticated session.
 * `now` fixes "today" for the validator, e.g. a request's `asOf` in the eval command.
 * @param {{ reader: import('../contracts/types.ts').DataReader, session: import('../contracts/types.ts').SessionContext, computeCost?: import('../validator/budget.js').ComputeCost, now?: () => number }} dependencies
 */
export function createTools({
  reader,
  session,
  computeCost = (plan, context) => calculatePlanCost(reader, context, plan),
  now = Date.now,
}) {
  const safeSession = parseSession(session);

  return {
    async get_profile(args) {
      parseToolArgs('get_profile', args);
      return parseToolResult(
        'get_profile',
        await reader.getProfile(safeSession),
      );
    },

    async search_places(args) {
      const parsed = parseToolArgs('search_places', args);
      const places = await reader.listPlaces();
      const filtered = places.filter((place) => {
        if (parsed.type && place.type !== parsed.type) return false;
        if (parsed.district && place.district !== parsed.district) return false;
        if (parsed.priceLevel && place.priceLevel !== parsed.priceLevel)
          return false;
        if (parsed.date && !isOpenAt(place, parsed.date, parsed.atMinute))
          return false;
        return true;
      });
      return parseToolResult('search_places', {
        datasetVersion: reader.info.version,
        places: filtered.map(publicPlace),
      });
    },

    async get_menu(args) {
      const parsed = parseToolArgs('get_menu', args);
      const place = await reader.getPlace(parsed.placeId);
      return parseToolResult('get_menu', {
        placeId: place.id,
        ticketPriceVnd: place.ticketPriceVnd,
        items: place.menu,
      });
    },

    async get_travel_time(args) {
      const parsed = parseToolArgs('get_travel_time', args);
      return parseToolResult('get_travel_time', {
        minutes: await reader.getTravelTime(
          parsed.fromPlaceId,
          parsed.toPlaceId,
        ),
      });
    },

    async get_weather(args) {
      const parsed = parseToolArgs('get_weather', args);
      return parseToolResult(
        'get_weather',
        await reader.getWeather(parsed.date),
      );
    },

    async compute_cost(args) {
      const parsed = parseToolArgs('compute_cost', args);
      return computeCost(parsePlan(parsed.plan), safeSession);
    },

    async validate_plan(args) {
      const parsed = parseToolArgs('validate_plan', args);
      const plan = parsePlan(parsed.plan);
      const validatePlan = createPlanValidator({
        dataReader: await withForecastSnapshot(reader, plan),
        computeCost,
        now,
      });
      return parseToolResult(
        'validate_plan',
        await validatePlan(plan, safeSession),
      );
    },
  };
}

export const createToolset = createTools;

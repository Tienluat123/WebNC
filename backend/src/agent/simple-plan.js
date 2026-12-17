import { visitSlots } from './open-slots.js';

// Longest first; a short visit still makes a valid stop in a short window.
const VISIT_MINUTES = [90, 60, 30, 15];
const MINUTES_PER_STOP = 120;
const MAX_STOPS_PER_DAY = 5;

/** The cheapest item, preferring an entry ticket at the same price.
 * @param {import('../contracts/types.ts').Place} place */
function cheapestItem(place) {
  return [...place.menu].sort(
    (a, b) =>
      a.priceVnd - b.priceVnd ||
      Number(b.kind === 'ticket') - Number(a.kind === 'ticket'),
  )[0];
}

/** The earliest visit that fits, trying the place's usual length first.
 * @param {import('./open-slots.js').Slot[]} slots @param {number} from
 * @param {number} to @param {number} usual */
function firstVisit(slots, from, to, usual) {
  for (const minutes of [usual, ...VISIT_MINUTES.filter((m) => m < usual)])
    for (const slot of [...slots].sort((a, b) => a.start - b.start)) {
      const start = Math.max(slot.start, from);
      if (start + minutes <= Math.min(slot.end, to))
        return { startMinute: start, endMinute: start + minutes };
    }
  return null;
}

/**
 * @typedef {import('../contracts/types.ts').Place} Place
 * @typedef {{date: string, startPlaceId: string, startMinute: number, endMinute: number}} Day
 * @typedef {{
 * places: Place[],
 * members: string[],
 * preferred: Set<string>,
 * getTravelTime: (from: string, to: string) => number | Promise<number>,
 * wetHours: (date: string) => Set<number> | null
 * }} Context
 * @typedef {{ from: string, free: number, budget: number, used: Set<string>, types: Set<string> }} Position
 * where the group is, from when, and what is left to spend and to visit
 */

/** One place as the next stop, or null when it does not fit.
 * @param {Context} context @param {Day} day @param {Position} position
 * @param {Place} place */
async function optionFor(context, day, position, place) {
  const item = cheapestItem(place);
  if (position.used.has(place.id) || !item || item.priceVnd > position.budget)
    return null;
  let travel;
  try {
    travel = await context.getTravelTime(position.from, place.id);
  } catch {
    return null;
  }
  const visit = firstVisit(
    visitSlots(place, day.date, context.wetHours),
    position.free + travel,
    day.endMinute,
    Math.min(90, Math.max(30, place.typicalDurationMinutes ?? 60)),
  );
  return visit && { place, item, travel, visit };
}

/** The lowest rank wins; at the same rank, the shorter trip.
 * @param {Context} context @param {Day} day @param {Position} position
 * @param {boolean} cheapestFirst */
async function nextStop(context, day, position, cheapestFirst) {
  let best = null;
  for (const place of context.places) {
    const option = await optionFor(context, day, position, place);
    if (!option) continue;
    let rank = option.item.priceVnd;
    if (!cheapestFirst) {
      // Earliest wins; the model's own candidates and a new kind of place are
      // worth a longer wait.
      rank = option.visit.startMinute;
      if (!context.preferred.has(place.id)) rank += 60;
      if (position.types.has(place.type)) rank += 60;
    }
    if (
      !best ||
      rank < best.rank ||
      (rank === best.rank && option.travel < best.travel)
    )
      best = { rank, ...option };
  }
  return best;
}

/** @param {Context} context @param {Day} day @param {number} budget
 * @param {Set<string>} used places of earlier days; this day's are added
 * @param {number} maxStops @param {boolean} cheapestFirst */
async function planDay(context, day, budget, used, maxStops, cheapestFirst) {
  const minutes = day.endMinute - day.startMinute;
  const wanted = Math.min(
    maxStops,
    Math.max(1, Math.round(minutes / MINUTES_PER_STOP)),
  );
  const position = {
    from: day.startPlaceId,
    free: day.startMinute,
    budget,
    used,
    types: new Set(),
  };
  const stops = [];
  while (stops.length < wanted) {
    const best = await nextStop(context, day, position, cheapestFirst);
    if (!best) break;
    const { place, item, visit } = best;
    used.add(place.id);
    position.types.add(place.type);
    position.budget -= item.priceVnd;
    position.from = place.id;
    position.free = visit.endMinute;
    stops.push({
      placeId: place.id,
      ...visit,
      items: context.members.map((memberRef) => ({
        memberRef,
        itemId: item.id,
        quantity: 1,
      })),
    });
  }
  return { stops, spent: budget - position.budget };
}

/** Plans the days in order; null when one of them gets no stop.
 * @param {Context} context @param {Day[]} days @param {number} perPerson
 * @param {number} maxStops @param {boolean} cheapestFirst */
async function planDays(context, days, perPerson, maxStops, cheapestFirst) {
  let left = perPerson;
  const used = new Set();
  const planned = [];
  for (const [index, day] of days.entries()) {
    // Keep an equal share for each day still to come.
    const budget = cheapestFirst
      ? left
      : Math.floor(left / (days.length - index));
    const { stops, spent } = await planDay(
      context,
      day,
      budget,
      used,
      maxStops,
      cheapestFirst,
    );
    if (!stops.length) return null;
    left -= spent;
    const { date, startPlaceId, startMinute, endMinute } = day;
    planned.push({ date, startPlaceId, startMinute, endMinute, stops });
  }
  return { days: planned };
}

/**
 * A plain schedule made by backend code, for when the model gave none that is
 * valid: nearby open places, one cheapest item per person, within the lowest
 * cap and the total. It is a proposal like the model's, so the caller still
 * runs the validator on it. Returns null when some day cannot get a stop.
 * @param {{
 * places: import('../contracts/types.ts').Place[],
 * days: {date: string, startPlaceId: string, startMinute: number, endMinute: number}[],
 * group: import('../contracts/types.ts').Group,
 * getTravelTime: (from: string, to: string) => number | Promise<number>,
 * wetHours: (date: string) => Set<number> | null,
 * preferredIds?: string[]
 * }} options
 * @returns {Promise<import('../contracts/types.ts').Plan | null>}
 */
export async function buildSimplePlan({
  places,
  days,
  group,
  getTravelTime,
  wetHours,
  preferredIds = [],
}) {
  const members = group.members.map(({ memberRef }) => memberRef);
  const perPerson = Math.min(
    ...group.members.map(({ capVnd }) => capVnd),
    Math.floor(group.totalBudgetVnd / members.length),
  );
  const context = {
    places,
    members,
    preferred: new Set(preferredIds),
    getTravelTime,
    wetHours,
  };
  return (
    (await planDays(context, days, perPerson, MAX_STOPS_PER_DAY, false)) ??
    (await planDays(context, days, perPerson, 1, true))
  );
}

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
  const preferred = new Set(preferredIds);

  /** @param {number} maxStops @param {boolean} cheapestFirst */
  const attempt = async (maxStops, cheapestFirst) => {
    let left = perPerson;
    const used = new Set();
    const planned = [];
    for (const [index, day] of days.entries()) {
      // Keep an equal share for each day still to come.
      let dayLeft = cheapestFirst
        ? left
        : Math.floor(left / (days.length - index));
      const wanted = Math.min(
        maxStops,
        Math.max(
          1,
          Math.round((day.endMinute - day.startMinute) / MINUTES_PER_STOP),
        ),
      );
      const stops = [];
      const types = new Set();
      let from = day.startPlaceId;
      let free = day.startMinute;
      while (stops.length < wanted) {
        let best = null;
        for (const place of places) {
          const item = cheapestItem(place);
          if (used.has(place.id) || !item || item.priceVnd > dayLeft) continue;
          let travel;
          try {
            travel = await getTravelTime(from, place.id);
          } catch {
            continue;
          }
          const visit = firstVisit(
            visitSlots(place, day.date, wetHours),
            free + travel,
            day.endMinute,
            Math.min(90, Math.max(30, place.typicalDurationMinutes ?? 60)),
          );
          if (!visit) continue;
          // Earliest wins; the model's own candidates and a new kind of place
          // are worth a longer wait.
          const rank = cheapestFirst
            ? item.priceVnd
            : visit.startMinute +
              (preferred.has(place.id) ? 0 : 60) +
              (types.has(place.type) ? 60 : 0);
          if (
            !best ||
            rank < best.rank ||
            (rank === best.rank && travel < best.travel)
          )
            best = { rank, travel, place, item, visit };
        }
        if (!best) break;
        used.add(best.place.id);
        types.add(best.place.type);
        dayLeft -= best.item.priceVnd;
        left -= best.item.priceVnd;
        from = best.place.id;
        free = best.visit.endMinute;
        stops.push({
          placeId: best.place.id,
          ...best.visit,
          items: members.map((memberRef) => ({
            memberRef,
            itemId: best.item.id,
            quantity: 1,
          })),
        });
      }
      if (!stops.length) return null;
      const { date, startPlaceId, startMinute, endMinute } = day;
      planned.push({ date, startPlaceId, startMinute, endMinute, stops });
    }
    return { days: planned };
  };

  return (await attempt(MAX_STOPS_PER_DAY, false)) ?? (await attempt(1, true));
}

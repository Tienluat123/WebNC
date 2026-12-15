/** @typedef {{ start: number, end: number }} Slot */

const DAY = 1440;

/** The periods a place is open on one date, in minutes after midnight. A
 * closing time past midnight belongs to the next date too.
 * @param {import('../contracts/types.ts').Place} place @param {string} date
 * @returns {Slot[]} */
export function openSlots(place, date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  const on = (day) =>
    place.openingHours.find((hours) => hours.weekday === day)?.intervals ?? [];
  return [
    ...on(weekday === 1 ? 7 : weekday - 1).map((interval) => ({
      start: 0,
      end: interval.endMinute - DAY,
    })),
    ...on(weekday).map((interval) => ({
      start: interval.startMinute,
      end: Math.min(interval.endMinute, DAY),
    })),
  ].filter(({ start, end }) => end > start);
}

/** What is left of the slots when the given hours are taken out, so an outdoor
 * visit can be placed around the rain.
 * @param {Slot[]} slots @param {Set<number>} hours @returns {Slot[]} */
export function withoutHours(slots, hours) {
  let left = slots;
  for (const hour of hours) {
    const from = hour * 60;
    left = left.flatMap(({ start, end }) =>
      [
        { start, end: Math.min(end, from) },
        { start: Math.max(start, from + 60), end },
      ].filter((slot) => slot.end > slot.start),
    );
  }
  return left;
}

/** The slots a visit may use: the opening hours and, for an outdoor place, only
 * the hours that are not too wet. Without a forecast, outdoor places have none.
 * @param {import('../contracts/types.ts').Place} place @param {string} date
 * @param {(date: string) => Set<number> | null} wetHours */
export function visitSlots(place, date, wetHours) {
  if (place.indoor) return openSlots(place, date);
  const wet = wetHours(date);
  return wet ? withoutHours(openSlots(place, date), wet) : [];
}

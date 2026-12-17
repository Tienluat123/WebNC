import { withoutHours } from './open-slots.js';

/** The brief permits a greedy scheduler for the model's chosen frame. Preserve
 * places, allocations, durations, day windows and, where possible, start times.
 * With `wetHours`, an outdoor stop is also moved out of the rain.
 * @param {import('../contracts/types.ts').Plan} input
 * @param {{toolLog:any[], call:(name:string,args:object)=>Promise<any>, wetHours?:(date:string)=>Set<number>|null}} context
 * @returns {Promise<import('../contracts/types.ts').Plan>} */
export async function placeFrameWithinHours(
  input,
  { toolLog, call, wetHours },
) {
  const plan = structuredClone(input);
  const places = new Map(
    toolLog
      .filter((entry) => entry.name === 'search_places' && entry.result)
      .flatMap((entry) => entry.result.places)
      .map((place) => [place.id, place]),
  );
  for (const day of plan.days) {
    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay() || 7;
    let previousPlaceId = day.startPlaceId;
    let previousEnd = day.startMinute;
    for (const stop of day.stops) {
      const duration = stop.endMinute - stop.startMinute;
      const place = places.get(stop.placeId);
      if (!place || duration <= 0) return input;
      const args = { fromPlaceId: previousPlaceId, toPlaceId: stop.placeId };
      const cached = toolLog.find(
        (entry) =>
          entry.name === 'get_travel_time' &&
          entry.args.fromPlaceId === args.fromPlaceId &&
          entry.args.toPlaceId === args.toPlaceId &&
          entry.result,
      );
      const travel = cached?.result ?? (await call('get_travel_time', args));
      if (!travel) return input;
      const earliest = previousEnd + travel.minutes;
      const open =
        place.openingHours.find((hours) => hours.weekday === weekday)
          ?.intervals ?? [];
      // No forecast for the date: leave the stop for the validator to refuse.
      const wet = (!place.indoor && wetHours?.(day.date)) || new Set();
      const intervals = withoutHours(
        open.map(({ startMinute, endMinute }) => ({
          start: startMinute,
          end: endMinute,
        })),
        wet,
      );
      const slotFrom = (from) =>
        intervals
          .map((interval) => ({
            start: Math.max(from, interval.start),
            end: interval.end,
          }))
          .filter(
            (interval) =>
              interval.start + duration <=
              Math.min(interval.end, day.endMinute),
          )
          .sort((a, b) => a.start - b.start)[0];
      // Keep the model's hour when it works, so meals stay spread over the day.
      const slot =
        slotFrom(Math.max(earliest, stop.startMinute)) ?? slotFrom(earliest);
      if (!slot) return input;
      stop.startMinute = slot.start;
      stop.endMinute = slot.start + duration;
      previousPlaceId = stop.placeId;
      previousEnd = stop.endMinute;
    }
  }
  return plan;
}

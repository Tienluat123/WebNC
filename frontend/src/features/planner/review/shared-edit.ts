import type { Plan } from '../../../api/plans';
import { formatTime } from '../schedule/TimeField';

type Day = Plan['days'][number];
type Stop = Day['stops'][number];
type PlaceName = (id: string) => string;

const timeRange = (from: number, to: number) =>
  `${formatTime(from)}–${formatTime(to)}`;

/** Stops keyed by place and visit number, so a place visited twice in one day
 * is compared visit by visit. */
function visits(stops: Stop[]): Map<string, Stop> {
  const seen = new Map<string, number>();
  return new Map(
    stops.map((stop) => {
      const visit = seen.get(stop.placeId) ?? 0;
      seen.set(stop.placeId, visit + 1);
      return [`${stop.placeId}#${visit}`, stop];
    }),
  );
}

// The order of chosen items carries no meaning, so compare them sorted.
const itemKey = (stop: Stop) =>
  stop.items
    .map(({ itemId, memberRef, quantity }) =>
      JSON.stringify([itemId, memberRef, quantity]),
    )
    .sort((a, b) => a.localeCompare(b))
    .join();

function describeStop(had: Stop | undefined, stop: Stop, name: string) {
  const now = timeRange(stop.startMinute, stop.endMinute);
  if (!had) return [`thêm ${name} (${now}).`];
  const changes: string[] = [];
  const was = timeRange(had.startMinute, had.endMinute);
  if (was !== now) changes.push(`${name} đổi từ ${was} sang ${now}.`);
  if (itemKey(had) !== itemKey(stop)) changes.push(`${name} đổi món đã chọn.`);
  return changes;
}

function describeDay(old: Day, next: Day, placeName: PlaceName) {
  const changes: string[] = [];
  const hours = timeRange(next.startMinute, next.endMinute);
  if (timeRange(old.startMinute, old.endMinute) !== hours)
    changes.push(`giờ cả ngày đổi thành ${hours}.`);
  const before = visits(old.stops);
  const after = visits(next.stops);
  for (const [key, stop] of after)
    changes.push(
      ...describeStop(before.get(key), stop, placeName(stop.placeId)),
    );
  for (const [key, stop] of before)
    if (!after.has(key)) changes.push(`bỏ ${placeName(stop.placeId)}.`);
  return changes;
}

/** Plain-language list of what changed from `before` to `after`, so someone
 * whose edit was refused can read the other person's change first. */
export function describeChanges(
  before: Plan,
  after: Plan,
  placeName: PlaceName,
): string[] {
  const length = Math.max(before.days.length, after.days.length);
  return Array.from({ length }, (_, index) => {
    const old = before.days[index];
    const next = after.days[index];
    let changes: string[];
    if (!old) changes = ['được thêm.'];
    else if (!next) changes = ['bị xóa.'];
    else changes = describeDay(old, next, placeName);
    return changes.map((change) => `Ngày ${index + 1}: ${change}`);
  }).flat();
}

/** Apply to `stop` only the times that differ between `before` and `mine`. */
function applyMyTimes(stop: Stop, before?: Stop, mine?: Stop) {
  if (!before || !mine) return;
  if (before.startMinute !== mine.startMinute)
    stop.startMinute = mine.startMinute;
  if (before.endMinute !== mine.endMinute) stop.endMinute = mine.endMinute;
}

/** Put my own time changes (mine vs base) on top of the other person's
 * version, so keeping my edit never discards a stop they changed that I did
 * not touch. */
export function rebaseEdit(base: Plan, mine: Plan, theirs: Plan): Plan {
  const merged = structuredClone(theirs);
  merged.days.forEach((day, index) => {
    const before = visits(base.days[index]?.stops ?? []);
    const my = visits(mine.days[index]?.stops ?? []);
    for (const [key, stop] of visits(day.stops))
      applyMyTimes(stop, before.get(key), my.get(key));
  });
  return merged;
}

import type { Plan } from '../../../api/plans';
import { formatTime } from '../schedule/TimeField';

type Stop = Plan['days'][number]['stops'][number];

const window = (stop: Stop) =>
  `${formatTime(stop.startMinute)}–${formatTime(stop.endMinute)}`;
const itemKey = (stop: Stop) =>
  JSON.stringify(
    stop.items
      .map(({ itemId, memberRef, quantity }) => [itemId, memberRef, quantity])
      .sort(),
  );

/** Plain-language list of what changed from `before` to `after`, so someone
 * whose edit was refused can read the other person's change first. */
export function describeChanges(
  before: Plan,
  after: Plan,
  placeName: (id: string) => string,
): string[] {
  const changes: string[] = [];
  const days = Math.max(before.days.length, after.days.length);
  for (let day = 0; day < days; day++) {
    const label = `Ngày ${day + 1}`;
    const old = before.days[day];
    const next = after.days[day];
    if (!old || !next) {
      changes.push(`${label}: ${next ? 'được thêm' : 'bị xóa'}.`);
      continue;
    }
    if (
      old.startMinute !== next.startMinute ||
      old.endMinute !== next.endMinute
    )
      changes.push(
        `${label}: giờ cả ngày đổi thành ${formatTime(next.startMinute)}–${formatTime(next.endMinute)}.`,
      );
    for (const stop of next.stops) {
      const had = old.stops.find((other) => other.placeId === stop.placeId);
      const name = placeName(stop.placeId);
      if (!had) changes.push(`${label}: thêm ${name} (${window(stop)}).`);
      else {
        if (window(had) !== window(stop))
          changes.push(
            `${label}: ${name} đổi từ ${window(had)} sang ${window(stop)}.`,
          );
        if (itemKey(had) !== itemKey(stop))
          changes.push(`${label}: ${name} đổi món đã chọn.`);
      }
    }
    for (const stop of old.stops)
      if (!next.stops.some((other) => other.placeId === stop.placeId))
        changes.push(`${label}: bỏ ${placeName(stop.placeId)}.`);
  }
  return changes;
}

/** Put my own time changes (mine vs base) on top of the other person's
 * version, so keeping my edit never discards a stop they changed that I did
 * not touch. */
export function rebaseEdit(base: Plan, mine: Plan, theirs: Plan): Plan {
  const merged = structuredClone(theirs);
  merged.days.forEach((day, dayIndex) => {
    const was = base.days[dayIndex];
    const my = mine.days[dayIndex];
    if (!was || !my) return;
    day.stops.forEach((stop) => {
      const before = was.stops.find((s) => s.placeId === stop.placeId);
      const after = my.stops.find((s) => s.placeId === stop.placeId);
      if (!before || !after) return;
      if (before.startMinute !== after.startMinute)
        stop.startMinute = after.startMinute;
      if (before.endMinute !== after.endMinute)
        stop.endMinute = after.endMinute;
    });
  });
  return merged;
}

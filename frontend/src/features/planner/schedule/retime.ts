import type { Plan } from '../../../api/plans';
import type { OpeningDay } from '../../../api/places';

type Day = Plan['days'][number];
interface Known {
  name: string;
  openingHours: OpeningDay[];
}

/** Re-time a day in its current order: keep each visit's length, add travel and
 * wait for opening. A suggestion only; the backend still validates the plan. */
export function retimeDay(
  day: Day,
  travelMinutes: (number | null | undefined)[],
  places: Record<string, Known>,
): { stops?: Day['stops']; error?: string } {
  const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay() || 7;
  const stops: Day['stops'] = [];
  let clock = day.startMinute;
  for (const [index, stop] of day.stops.entries()) {
    const place = places[stop.placeId];
    const label = `Điểm ${index + 1}${place ? ` (${place.name})` : ''}`;
    const travel = travelMinutes[index];
    if (typeof travel !== 'number')
      return { error: `${label}: chưa có thời gian di chuyển tới đây.` };
    const length = stop.endMinute - stop.startMinute;
    if (!(length > 0))
      return { error: `${label}: hãy sửa giờ đến và giờ rời trước.` };
    const arrival = clock + travel;
    const intervals = place?.openingHours.find(
      (entry) => entry.weekday === weekday,
    )?.intervals;
    let start: number | undefined = arrival;
    if (intervals)
      start = intervals
        .map((interval) => ({
          start: Math.max(arrival, interval.startMinute),
          end: interval.endMinute,
        }))
        .find((slot) => slot.start + length <= slot.end)?.start;
    if (start === undefined)
      return { error: `${label}: không còn khung giờ mở cửa đủ dài.` };
    if (start + length > day.endMinute)
      return { error: `${label}: vượt quá giờ kết thúc ngày.` };
    stops.push({ ...stop, startMinute: start, endMinute: start + length });
    clock = start + length;
  }
  return { stops };
}

const VIOLATION_TEXT: [string, string][] = [
  ['stop is not fully within opening hours', 'nằm ngoài giờ mở cửa'],
  ['stop duration must be positive', 'giờ rời phải sau giờ đến'],
  ['stop is outside the daily time window', 'nằm ngoài khung giờ của ngày'],
  ['travel time is unavailable', 'chưa có thời gian di chuyển cho chặng này'],
  [
    'gap is shorter than the required travel time',
    'khoảng nghỉ ngắn hơn thời gian di chuyển',
  ],
  ['complete, checked place is required', 'địa điểm không còn dùng được'],
  ['item does not belong to this place', 'có món không thuộc địa điểm này'],
  ['allocation refers to a non-member', 'phân món cho người không trong nhóm'],
  ['dates must be unique and increasing', 'ngày phải khác nhau và tăng dần'],
  ['daily time window must be positive', 'giờ kết thúc phải sau giờ bắt đầu'],
  [
    'date has already passed',
    'ngày này đã qua, hãy đổi ngày từ hôm nay trở đi',
  ],
  ['outdoor stops require a date', 'điểm ngoài trời phải trong 7 ngày tới'],
  ['usable forecast is required', 'chưa có dự báo cho điểm ngoài trời'],
  ['forecast coverage is missing', 'dự báo thiếu cho khung giờ này'],
  ['rain probability exceeds', 'khả năng mưa trên 60% ở điểm ngoài trời'],
  ['exceeds the lowest personal cap', 'Có người chi vượt giới hạn thấp nhất'],
  ['exceeds the total budget', 'Tổng chi vượt ngân sách nhóm'],
];

/** Turn a backend violation into Vietnamese and, when it names one, the day and
 * stop (both zero-based) to fix. */
export function locateViolation(detail: string): {
  text: string;
  day?: number;
  stop?: number;
} {
  const match = /^Day (\d+)(?:, stop (\d+))?: /.exec(detail);
  const rest = match ? detail.slice(match[0].length) : detail;
  const known = VIOLATION_TEXT.find(([english]) => rest.includes(english));
  const body = known ? `${known[1]}.` : rest;
  if (!match) return { text: body };
  const prefix = match[2]
    ? `Ngày ${match[1]}, điểm ${match[2]}: `
    : `Ngày ${match[1]}: `;
  return {
    day: Number(match[1]) - 1,
    ...(match[2] ? { stop: Number(match[2]) - 1 } : {}),
    text: prefix + body,
  };
}

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** Opening hours on the trip date, and whether the visit fits one period.
 * Display only: the backend validator remains the check that counts. */
export function openingOnDate(
  openingHours: OpeningDay[],
  date: string,
  startMinute: number,
  endMinute: number,
): { text: string; fits: boolean } {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  const intervals =
    openingHours.find((entry) => entry.weekday === weekday)?.intervals ?? [];
  if (!intervals.length) return { text: 'Đóng cửa cả ngày', fits: false };
  return {
    text: `Mở cửa ${intervals
      .map(
        ({ startMinute: from, endMinute: to }) => `${clock(from)}–${clock(to)}`,
      )
      .join(', ')}`,
    fits: intervals.some(
      (interval) =>
        startMinute >= interval.startMinute && endMinute <= interval.endMinute,
    ),
  };
}

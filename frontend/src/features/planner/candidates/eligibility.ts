import type { PlacePreview } from '../../../api/places';
import type { ProposalRequest, ScheduleDays } from '../../../api/plans';

export const MIN_CANDIDATES = 8;
/** Same bound as the backend: a trip is at most this many days. */
export const MAX_TRIP_DAYS = 7;
const DAY_MS = 86_400_000;

/** The dates of a request: `date`, or `date` to `endDate` inclusive. Empty when
 * the end date is before the start or the trip is longer than the bound. */
export function tripDates(request: { date: string; endDate?: string }) {
  if (!request.endDate) return [request.date];
  const first = Date.parse(`${request.date}T00:00:00Z`);
  const count =
    Math.round((Date.parse(`${request.endDate}T00:00:00Z`) - first) / DAY_MS) +
    1;
  if (!(count >= 1 && count <= MAX_TRIP_DAYS)) return [];
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * DAY_MS).toISOString().slice(0, 10),
  );
}

/** One schedule day per trip date, all with the requested start and hours. */
export function tripDays(request: ProposalRequest): ScheduleDays {
  const { startPlaceId, startMinute, endMinute } = request;
  return tripDates(request).map((date) => ({
    date,
    startPlaceId,
    startMinute,
    endMinute,
  }));
}

/** The latest end date the form allows; undefined while the date is cleared. */
export function lastTripDate(date: string) {
  const first = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(first)
    ? undefined
    : new Date(first + (MAX_TRIP_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
}

/** Mirrors the backend proposal filters so a narrow search is visible before
 * calling the model. The backend remains the authority. */
export function countEligible(
  places: PlacePreview[],
  request: Omit<ProposalRequest, 'startPlaceId'>,
) {
  const weekdays = tripDates(request).map(
    (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7,
  );
  return places.filter(
    (place) =>
      (!request.type || place.type === request.type) &&
      (!request.district || place.district === request.district) &&
      (!request.priceLevel || place.priceLevel === request.priceLevel) &&
      weekdays.some((weekday) =>
        place.openingHours.some(
          (day) =>
            day.weekday === weekday &&
            day.intervals.some(
              (interval) =>
                interval.startMinute < request.endMinute &&
                interval.endMinute > request.startMinute,
            ),
        ),
      ),
  ).length;
}

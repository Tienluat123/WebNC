import type { PlacePreview } from '../../../api/places';
import type { ProposalRequest } from '../../../api/plans';

export const MIN_CANDIDATES = 8;

/** Mirrors the backend proposal filters so a narrow search is visible before
 * calling the model. The backend remains the authority. */
export function countEligible(
  places: PlacePreview[],
  request: Omit<ProposalRequest, 'startPlaceId'>,
) {
  const weekday = new Date(`${request.date}T00:00:00Z`).getUTCDay() || 7;
  return places.filter(
    (place) =>
      (!request.type || place.type === request.type) &&
      (!request.district || place.district === request.district) &&
      (!request.priceLevel || place.priceLevel === request.priceLevel) &&
      place.openingHours.some(
        (day) =>
          day.weekday === weekday &&
          day.intervals.some(
            (interval) =>
              interval.startMinute < request.endMinute &&
              interval.endMinute > request.startMinute,
          ),
      ),
  ).length;
}

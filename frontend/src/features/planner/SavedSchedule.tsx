import type { PlannerPlace, SavedPlan } from '../../api/plans';
import type { PlacePreview } from '../../api/places';
import { CostSummary } from './SpendingReview';
import { formatTime } from './TimeField';

export default function SavedSchedule({
  draft,
  places,
  details,
  memberRefs,
}: {
  draft: SavedPlan;
  places: PlacePreview[];
  details: Record<string, PlannerPlace>;
  memberRefs: string[];
}) {
  function placeName(id: string) {
    return (
      places.find((place) => place.id === id)?.name ??
      'Chưa tải được thông tin địa điểm'
    );
  }
  return (
    <section aria-labelledby="saved-heading">
      <h2 id="saved-heading">Lịch đã lưu và chia sẻ với nhóm</h2>
      {draft.plan.days.map((day, dayIndex) => (
        <section className="planner-panel" key={dayIndex}>
          <h3>
            {day.date} · {formatTime(day.startMinute)}–
            {formatTime(day.endMinute)}
          </h3>
          <ol>
            {day.stops.map((stop, stopIndex) => (
              <li key={stopIndex}>
                <strong>{placeName(stop.placeId)}</strong> ·{' '}
                {formatTime(stop.startMinute)}–{formatTime(stop.endMinute)}
                {stop.items.length > 0 && (
                  <ul>
                    {stop.items.map((item, itemIndex) => (
                      <li key={itemIndex}>
                        {details[stop.placeId]?.menu.find(
                          (entry) => entry.id === item.itemId,
                        )?.name ?? 'Chưa tải được tên món'}{' '}
                        × {item.quantity}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <CostSummary cost={draft.cost} memberRefs={memberRefs} />
    </section>
  );
}

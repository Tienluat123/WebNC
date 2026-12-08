import type { PlacePreview } from '../../../api/places';
import { typeLabel } from '../../../utils/labels';

export default function UnscheduledPlaces({
  places,
  pinnedIds,
  dayNumber,
  disabled,
  addingId,
  onFocus,
  onAdd,
}: {
  places: PlacePreview[];
  pinnedIds: string[];
  dayNumber: number;
  disabled: boolean;
  addingId: string | null;
  onFocus: (id: string) => void;
  onAdd: (place: PlacePreview) => void;
}) {
  return (
    <details className="unscheduled-places" open>
      <summary>
        Chưa xếp vào lịch <span className="result-count">{places.length}</span>
      </summary>
      <p>Những điểm đã chọn chưa có điểm dừng trong hành trình.</p>
      {places.length ? (
        <ul>
          {places.map((place) => (
            <li key={place.id} data-place-id={place.id}>
              <div>
                <button
                  type="button"
                  className="unscheduled-name"
                  aria-label={`Xem ${place.name} trên bản đồ`}
                  onClick={() => onFocus(place.id)}
                >
                  {place.name}
                </button>
                <small>
                  {typeLabel(place.type)}
                  {pinnedIds.includes(place.id) && (
                    <span className="unscheduled-pin">★ Đã pin</span>
                  )}
                </small>
              </div>
              <button
                type="button"
                className="unscheduled-add"
                disabled={disabled}
                onClick={() => onAdd(place)}
                aria-label={`Thêm ${place.name} vào ngày ${dayNumber}`}
              >
                {addingId === place.id
                  ? 'Đang thêm…'
                  : `+ Thêm vào ngày ${dayNumber}`}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="unscheduled-complete" role="status">
          Tất cả điểm đã được xếp vào hành trình.
        </p>
      )}
    </details>
  );
}

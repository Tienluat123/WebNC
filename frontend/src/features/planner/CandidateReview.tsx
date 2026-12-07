import type { PlacePreview } from '../../api/places';
import { districtLabel, PRICE_LEVEL_LABEL } from '../../utils/labels';

interface Props {
  places: PlacePreview[];
  selected: string[];
  pinned: string[];
  busy: boolean;
  ready: boolean;
  onSelect: (id: string) => void;
  onPin: (id: string) => void;
  onConfirm: () => void;
}

export default function CandidateReview({
  places,
  selected,
  pinned,
  busy,
  ready,
  onSelect,
  onPin,
  onConfirm,
}: Props) {
  return (
    <section aria-labelledby="candidate-review-heading" aria-busy={busy}>
      <h2 id="candidate-review-heading">1. Xác nhận địa điểm</h2>
      <p>Giữ lại nơi muốn đi. Pin những nơi lịch bắt buộc phải có.</p>
      <ul className="candidate-grid">
        {places.map((place) => (
          <li
            key={place.id}
            className={!selected.includes(place.id) ? 'candidate-removed' : ''}
          >
            <h3>{place.name}</h3>
            <p>
              {districtLabel(place.district)} ·{' '}
              {PRICE_LEVEL_LABEL[place.priceLevel]}
            </p>
            <div className="planner-actions">
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(place.id)}
                  disabled={busy}
                  onChange={() => onSelect(place.id)}
                />{' '}
                Giữ lại
              </label>
              <button
                type="button"
                aria-pressed={pinned.includes(place.id)}
                disabled={busy}
                onClick={() => onPin(place.id)}
              >
                {pinned.includes(place.id) ? 'Đã pin' : 'Pin'}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p role="status">
        Đã chọn {selected.length} nơi · Đã pin {pinned.length} nơi
      </p>
      {(places.length < 8 || places.length > 12) && (
        <p>Cần danh sách đề xuất gồm 8–12 địa điểm để xác nhận.</p>
      )}
      {!ready && <p>Đăng nhập và chọn nhóm để xác nhận địa điểm.</p>}
      <button
        type="button"
        className="planner-primary"
        disabled={
          busy ||
          !ready ||
          selected.length === 0 ||
          places.length < 8 ||
          places.length > 12
        }
        onClick={onConfirm}
      >
        {busy ? 'Đang xử lý…' : 'Confirm địa điểm'}
      </button>
    </section>
  );
}

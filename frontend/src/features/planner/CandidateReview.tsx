import type { PlacePreview } from '../../api/places';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../utils/labels';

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
      <div className="section-heading">
        <div>
          <h2 id="candidate-review-heading">Chọn những điểm bạn muốn đến</h2>
          <p className="section-description">
            Giữ lại nơi muốn đi. Pin những nơi lịch bắt buộc phải có.
          </p>
        </div>
      </div>
      <ul className="candidate-grid">
        {places.map((place, index) => (
          <li
            key={place.id}
            className={
              !selected.includes(place.id)
                ? 'candidate-removed'
                : pinned.includes(place.id)
                  ? 'candidate-pinned'
                  : ''
            }
          >
            <div className="candidate-card-top">
              <span className="candidate-number">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="place-type">{typeLabel(place.type)}</span>
            </div>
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
      <div className="confirmation-bar">
        <p role="status">
          Đã chọn {selected.length} nơi · Đã pin {pinned.length} nơi
        </p>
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
          {busy ? 'Đang xử lý…' : 'Xác nhận địa điểm'}
        </button>
      </div>
      {(places.length < 8 || places.length > 12) && (
        <p className="planner-note">
          Cần danh sách đề xuất gồm 8–12 địa điểm để xác nhận.
        </p>
      )}
      {!ready && (
        <p className="planner-note">
          Đăng nhập và chọn nhóm để xác nhận địa điểm.
        </p>
      )}
    </section>
  );
}

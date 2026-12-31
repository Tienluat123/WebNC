import type { PlacePreview } from '../../../api/places';
import type { CandidateProposal } from '../../../api/plans';

const PERIOD_LABELS = {
  morning: 'Buổi sáng',
  afternoon: 'Buổi chiều',
  evening: 'Buổi tối',
};
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../../utils/labels';
import PlacePhoto from '../../../utils/PlacePhoto';
import { memberLabel, useBudget } from '../budget';

interface Props {
  places: PlacePreview[];
  selected: string[];
  pinned: string[];
  busy: boolean;
  ready: boolean;
  onSelect: (id: string) => void;
  onPin: (id: string) => void;
  onConfirm: () => void;
  focusedId?: string | null;
  onFocus: (id: string) => void;
  onRemoveProposal?: (id: string) => void;
  proposal?: CandidateProposal;
  memberRefs?: string[];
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
  focusedId,
  onFocus,
  onRemoveProposal,
  proposal,
  memberRefs = [],
}: Props) {
  const selfMemberRef = useBudget()?.selfMemberRef;
  return (
    <section aria-labelledby="candidate-review-heading" aria-busy={busy}>
      <div className="section-heading">
        <div>
          <h2 id="candidate-review-heading">
            Đề xuất của bạn{' '}
            <span className="proposal-count">{places.length}/12</span>
          </h2>
          <p className="section-description">
            Giữ lại nơi muốn đi. Ghim bắt buộc những nơi lịch phải có.
          </p>
        </div>
      </div>
      {proposal && (
        <div className="proposal-frame" aria-label="Gợi ý khung ngày">
          {Object.entries(PERIOD_LABELS).map(([period, label]) => (
            <span key={period}>
              <strong>{label}</strong>
              {
                proposal.candidates.filter(
                  (candidate) => candidate.timeOfDay === period,
                ).length
              }{' '}
              điểm gợi ý
            </span>
          ))}
          <small>Bạn sẽ xem lịch và chi phí cụ thể sau khi xác nhận.</small>
        </div>
      )}
      {!places.length && (
        <div className="empty-state">
          <h3>Bạn muốn bắt đầu từ đâu?</h3>
          <p>
            Chọn một điểm trên bản đồ, xem thông tin rồi thêm vào đề xuất. Cần
            8–12 địa điểm trước khi xác nhận.
          </p>
        </div>
      )}
      <ul className="candidate-grid">
        {places.map((place, index) => (
          <li
            key={place.id}
            data-focused={focusedId === place.id}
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
              <button
                type="button"
                className="map-link"
                onClick={() => onFocus(place.id)}
                aria-label={`Xem ${place.name} trên bản đồ`}
              >
                ↗
              </button>
            </div>
            <div
              className={`candidate-card-content${
                place.image ? '' : ' candidate-card-content-full'
              }`}
            >
              {place.image && (
                <div className="candidate-card-media">
                  <PlacePhoto place={place} links />
                </div>
              )}
              <div className="candidate-card-details">
                <h3>{place.name}</h3>
                <p>
                  {districtLabel(place.district)} ·{' '}
                  {PRICE_LEVEL_LABEL[place.priceLevel]}
                </p>
                {proposal?.candidates
                  .filter((candidate) => candidate.placeId === place.id)
                  .map((candidate) => (
                    <div className="candidate-score" key={candidate.placeId}>
                      <div>
                        <strong>{candidate.score}/10 phù hợp</strong>
                        <span>{PERIOD_LABELS[candidate.timeOfDay]}</span>
                      </div>
                      <p>{candidate.reason}</p>
                      <details>
                        <summary>Điểm theo từng thành viên</summary>
                        <ul>
                          {candidate.memberScores.map((member) => (
                            <li key={member.memberRef}>
                              <strong>
                                {memberLabel(
                                  member.memberRef,
                                  memberRefs,
                                  selfMemberRef,
                                )}{' '}
                                · {member.score}/10
                              </strong>
                              <p>{member.reason}</p>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  ))}
              </div>
            </div>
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
                {pinned.includes(place.id)
                  ? 'Đã ghim bắt buộc'
                  : 'Ghim bắt buộc'}
              </button>
              {onRemoveProposal && (
                <button
                  type="button"
                  className="button-text"
                  disabled={busy}
                  onClick={() => onRemoveProposal(place.id)}
                >
                  Bỏ đề xuất
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="confirmation-bar">
        <p role="status">
          Đã chọn {selected.length} nơi · Ghim bắt buộc {pinned.length} nơi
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

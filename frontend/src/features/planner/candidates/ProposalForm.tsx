import { useState, type FormEvent } from 'react';
import type { ProposalRequest } from '../../../api/plans';
import type { PlacePreview } from '../../../api/places';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../../utils/labels';
import TimeField from '../schedule/TimeField';
import StartPlaceField from '../schedule/StartPlaceField';
import {
  countEligible,
  lastTripDate,
  MAX_TRIP_DAYS,
  MIN_CANDIDATES,
  tripDates,
} from './eligibility';

export default function ProposalForm({
  places,
  busy,
  proposing = false,
  ready,
  existing,
  onPropose,
  mapPlace,
}: {
  places: PlacePreview[];
  busy: boolean;
  proposing?: boolean;
  ready: boolean;
  existing?: ProposalRequest;
  onPropose: (request: ProposalRequest) => void;
  mapPlace?: PlacePreview;
}) {
  const [date, setDate] = useState(
    existing?.date ??
      new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }),
  );
  const [endDate, setEndDate] = useState(existing?.endDate ?? '');
  const [startPlaceId, setStartPlaceId] = useState(
    existing?.startPlaceId ?? places[0]?.id ?? '',
  );
  const [startMinute, setStartMinute] = useState(existing?.startMinute ?? 540);
  const [endMinute, setEndMinute] = useState(existing?.endMinute ?? 1080);
  const [type, setType] = useState(existing?.type ?? '');
  const [district, setDistrict] = useState(existing?.district ?? '');
  const [priceLevel, setPriceLevel] = useState(
    existing?.priceLevel?.toString() ?? '',
  );
  const [error, setError] = useState('');
  const types = [...new Set(places.map((place) => place.type))].sort();
  const districts = [...new Set(places.map((place) => place.district))].sort();
  const dates = tripDates({ date, endDate: endDate || undefined });
  const eligible = countEligible(places, {
    date,
    endDate: endDate || undefined,
    startMinute,
    endMinute,
    type: type || undefined,
    district: district || undefined,
    priceLevel: priceLevel ? Number(priceLevel) : undefined,
  });
  // An invalid time is reported by the time fields, not as a narrow filter.
  const tooNarrow =
    !!places.length && startMinute < endMinute && eligible < MIN_CANDIDATES;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (startMinute >= endMinute) {
      setError('Giờ bắt đầu phải trước giờ kết thúc.');
      return;
    }
    if (!dates.length) {
      setError(
        `Ngày về phải từ ngày đi trở đi, tối đa ${MAX_TRIP_DAYS} ngày liên tiếp.`,
      );
      return;
    }
    setError('');
    onPropose({
      date,
      ...(endDate && endDate !== date ? { endDate } : {}),
      startPlaceId,
      startMinute,
      endMinute,
      ...(type ? { type } : {}),
      ...(district ? { district } : {}),
      ...(priceLevel ? { priceLevel: Number(priceLevel) } : {}),
    });
  }
  return (
    <details className="proposal-request" open={!existing}>
      <summary>{existing ? 'Yêu cầu chuyến đi' : 'Bạn muốn đi đâu?'}</summary>
      <form className="proposal-form" onSubmit={submit}>
        <p>AI gợi ý 8–12 điểm kèm lý do, rồi bạn chọn nơi muốn giữ lại.</p>
        <fieldset disabled={busy}>
          <legend className="sr-only">Yêu cầu chuyến đi</legend>
          <div className="proposal-fields">
            <label>
              Ngày đi
              <input
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
            <label>
              Ngày về (không bắt buộc)
              <input
                type="date"
                value={endDate}
                min={date}
                max={lastTripDate(date)}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
            <StartPlaceField
              places={places}
              value={startPlaceId}
              onChange={setStartPlaceId}
              mapPlace={mapPlace}
            />
            <TimeField
              label="Bắt đầu"
              value={startMinute}
              onChange={setStartMinute}
            />
            <TimeField
              label="Kết thúc"
              value={endMinute}
              end
              onChange={setEndMinute}
            />
          </div>
          <details
            className="proposal-filters"
            open={
              !!(existing?.type || existing?.district || existing?.priceLevel)
            }
          >
            <summary>Lọc thêm theo loại, khu vực, mức giá</summary>
            <div className="proposal-fields">
              <label>
                Chỉ chọn loại địa điểm
                <select
                  value={type}
                  onChange={(event) => setType(event.target.value)}
                >
                  <option value="">Tất cả loại</option>
                  {types.map((value) => (
                    <option key={value} value={value}>
                      {typeLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Khu vực
                <select
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                >
                  <option value="">Tất cả khu vực</option>
                  {districts.map((value) => (
                    <option key={value} value={value}>
                      {districtLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Mức giá
                <select
                  value={priceLevel}
                  onChange={(event) => setPriceLevel(event.target.value)}
                >
                  <option value="">Tất cả mức giá</option>
                  {Object.entries(PRICE_LEVEL_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>
          {error && <p role="alert">{error}</p>}
          {!!places.length && startMinute < endMinute && (
            <p role="status" className={tooNarrow ? 'error' : 'planner-note'}>
              {tooNarrow
                ? `Chỉ có ${eligible} địa điểm khớp, cần ít nhất ${MIN_CANDIDATES}. Hãy nới bộ lọc, đổi ngày hoặc giờ.`
                : `${eligible} địa điểm khớp bộ lọc, ngày và giờ đã chọn.`}
            </p>
          )}
          <button
            type="submit"
            className="button-primary"
            disabled={!ready || !places.length || tooNarrow}
          >
            {proposing
              ? 'AI đang tìm điểm phù hợp…'
              : existing
                ? 'Tạo lại đề xuất bằng AI'
                : 'Gợi ý địa điểm bằng AI'}
          </button>
        </fieldset>
        {!ready && (
          <small>
            Đăng nhập và chọn nhóm để nhận gợi ý AI. Bạn vẫn có thể tự chọn trên
            bản đồ.
          </small>
        )}
      </form>
    </details>
  );
}

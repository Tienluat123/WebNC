import { useEffect, useState } from 'react';
import './places.css';
import {
  listPlaces,
  getPlace,
  type PlaceDetail,
  type PlaceFilters,
  type PlacePreview,
} from '../../api/places';
import PlaceDetailView from './PlaceDetailView';
import PlacePhoto from '../../utils/PlacePhoto';
import { isOpenAt } from '../../utils/openNow';
import { getMyPlaces, type MyPlaces } from '../../api/placeActivity';
import VisitedPlacesMap from './VisitedPlacesMap';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../utils/labels';

const PRICE_LEVELS = [1, 2, 3, 4] as const;

function FilterForm({
  onSearch,
  loading,
  catalogue,
}: {
  onSearch: (f: PlaceFilters) => void;
  loading: boolean;
  catalogue: PlacePreview[];
}) {
  const [type, setType] = useState('');
  const [district, setDistrict] = useState('');
  const [priceLevel, setPriceLevel] = useState('');
  const [openMode, setOpenMode] = useState<'any' | 'now' | 'at'>('any');
  const [openAt, setOpenAt] = useState(() =>
    new Date()
      .toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
      .slice(0, 16)
      .replace(' ', 'T'),
  );
  const types = [...new Set(catalogue.map((place) => place.type))].sort(
    (a, b) => typeLabel(a).localeCompare(typeLabel(b), 'vi'),
  );
  const districts = [...new Set(catalogue.map((place) => place.district))].sort(
    (a, b) => districtLabel(a).localeCompare(districtLabel(b), 'vi'),
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const filters: PlaceFilters = {};
    if (type.trim()) filters.type = type.trim();
    if (district.trim()) filters.district = district.trim();
    if (priceLevel)
      filters.priceLevel = Number(priceLevel) as (typeof PRICE_LEVELS)[number];
    if (openMode === 'now') filters.openNow = true;
    if (openMode === 'at' && openAt) filters.openAt = openAt;
    onSearch(filters);
  }

  function handleReset() {
    setType('');
    setDistrict('');
    setPriceLevel('');
    setOpenMode('any');
    onSearch({});
  }

  return (
    <form className="filter-form" onSubmit={handleSubmit} onReset={handleReset}>
      <div className="filter-row">
        <div className="filter-group">
          <label htmlFor="filter-type">Loại</label>
          <select
            id="filter-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">Tất cả loại địa điểm</option>
            {types.map((value) => (
              <option key={value} value={value}>
                {typeLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="filter-district">Quận</label>
          <select
            id="filter-district"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          >
            <option value="">Tất cả khu vực</option>
            {districts.map((value) => (
              <option key={value} value={value}>
                {districtLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="filter-price">Mức giá</label>
          <select
            id="filter-price"
            value={priceLevel}
            onChange={(e) => setPriceLevel(e.target.value)}
          >
            <option value="">Tất cả</option>
            {PRICE_LEVELS.map((n) => (
              <option key={n} value={n}>
                {PRICE_LEVEL_LABEL[n]}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="filter-open">Giờ mở cửa</label>
          <select
            id="filter-open"
            value={openMode}
            onChange={(e) =>
              setOpenMode(e.target.value as 'any' | 'now' | 'at')
            }
          >
            <option value="any">Không lọc theo giờ</option>
            <option value="now">Đang mở cửa</option>
            <option value="at">Mở lúc ngày, giờ chọn</option>
          </select>
        </div>
        {openMode === 'at' && (
          <div className="filter-group">
            <label htmlFor="filter-open-at">Ngày và giờ (giờ Việt Nam)</label>
            <input
              id="filter-open-at"
              type="datetime-local"
              required
              value={openAt}
              onChange={(e) => setOpenAt(e.target.value)}
            />
          </div>
        )}
      </div>
      <div className="filter-actions">
        <button className="button-primary" type="submit" disabled={loading}>
          Tìm kiếm
        </button>
        <button type="reset" disabled={loading}>
          Xóa bộ lọc
        </button>
      </div>
    </form>
  );
}

function PlaceCard({
  place,
  onClick,
}: {
  place: PlacePreview;
  onClick: () => void;
}) {
  const open = isOpenAt(place.openingHours);
  return (
    <li>
      <button
        className="place-card"
        onClick={onClick}
        aria-label={`Xem chi tiết ${place.name}`}
      >
        <PlacePhoto place={place} />
        <div className="place-card-top">
          <span className="place-type">{typeLabel(place.type)}</span>
          <span className="place-setting">
            {place.indoor ? 'Trong nhà' : 'Ngoài trời'}
          </span>
        </div>
        <h3>{place.name}</h3>
        <p className="place-location">{districtLabel(place.district)}</p>
        <p className="place-facts">
          <span className={open ? 'open-badge' : 'open-badge closed'}>
            {open ? 'Đang mở' : 'Đang đóng'}
          </span>
          {place.typicalDurationMinutes && (
            <span>Ghé khoảng {place.typicalDurationMinutes} phút</span>
          )}
        </p>
        <div className="place-card-bottom">
          <div>
            <span className="price-caption">Mức chi tiêu</span>
            <strong>{PRICE_LEVEL_LABEL[place.priceLevel]}</strong>
            {place.ticketPriceVnd > 0 && (
              <small className="ticket-badge">
                Vé: {place.ticketPriceVnd.toLocaleString('vi-VN')} ₫
              </small>
            )}
          </div>
          <span className="card-arrow" aria-hidden="true">
            ↗
          </span>
        </div>
      </button>
    </li>
  );
}

function MyPlacesSection({ token }: { readonly token: string }) {
  const [mine, setMine] = useState<MyPlaces | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getMyPlaces(token).then(
      (next) => {
        if (!cancelled) setMine(next);
      },
      (err: unknown) => {
        if (!cancelled)
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải địa điểm của bạn.',
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (error)
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  if (!mine) return <p role="status">Đang tải địa điểm của bạn…</p>;
  return (
    <section className="my-places-section" aria-labelledby="my-places-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Dấu chân của bạn</p>
          <h2 id="my-places-heading">Địa điểm của tôi</h2>
        </div>
        <span className="result-count">
          {mine.checkIns.length} nơi đã check-in
        </span>
      </div>
      {mine.checkIns.length > 0 ? (
        <div className="my-places-grid">
          <VisitedPlacesMap places={mine.checkIns.map(({ place }) => place)} />
          <ul className="visited-place-list">
            {mine.checkIns.map(({ place, checkedInAt }) => (
              <li key={place.id}>
                <strong>{place.name}</strong>
                <span>{new Date(checkedInAt).toLocaleDateString('vi-VN')}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="empty-state">Bạn chưa check-in địa điểm nào.</p>
      )}
      {mine.wantToGo.length > 0 && (
        <p className="want-summary">
          <strong>{mine.wantToGo.length}</strong> địa điểm trong danh sách muốn
          đi.
        </p>
      )}
    </section>
  );
}

export default function PlacesPage({
  accessToken = null,
}: {
  readonly accessToken?: string | null;
}) {
  const [filters, setFilters] = useState<PlaceFilters>({});
  const [places, setPlaces] = useState<PlacePreview[]>([]);
  const [catalogue, setCatalogue] = useState<PlacePreview[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true);
    setListError('');
    listPlaces(filters, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setPlaces(items);
          if (Object.keys(filters).length === 0) setCatalogue(items);
          setListLoading(false);
        }
      },
      (err: unknown) => {
        if (!controller.signal.aborted) {
          setListError(
            err instanceof Error ? err.message : 'Lỗi không xác định.',
          );
          setListLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [filters]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    getPlace(selectedId, controller.signal).then(
      (d) => {
        if (!controller.signal.aborted) {
          setDetail(d);
          setDetailLoading(false);
        }
      },
      (err: unknown) => {
        if (!controller.signal.aborted) {
          setDetailError(
            err instanceof Error ? err.message : 'Lỗi không xác định.',
          );
          setDetailLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [selectedId]);

  const showDetail = selectedId !== null;

  return (
    <main className="places-page">
      <header className="page-header places-header">
        <div>
          <p className="eyebrow">Một ngày ở Sài Gòn</p>
          <h1>Khám phá địa điểm</h1>
          <p className="intro">
            Tìm điểm dừng yêu thích cho chuyến đi cùng nhóm.
          </p>
        </div>
        {catalogue.length > 0 && (
          <div className="catalogue-summary">
            <strong>{catalogue.length}</strong>
            <span>địa điểm để khám phá</span>
          </div>
        )}
      </header>

      {showDetail ? (
        <section aria-label="Chi tiết địa điểm" aria-busy={detailLoading}>
          {detailLoading ? (
            <p role="status">Đang tải…</p>
          ) : detailError ? (
            <>
              <p className="error" role="alert">
                {detailError}
              </p>
              <button onClick={() => setSelectedId(null)}>← Quay lại</button>
            </>
          ) : detail ? (
            <PlaceDetailView
              place={detail}
              onBack={() => setSelectedId(null)}
              accessToken={accessToken}
            />
          ) : null}
        </section>
      ) : (
        <section aria-labelledby="places-heading" aria-busy={listLoading}>
          <div className="section-heading">
            <h2 id="places-heading">Danh sách địa điểm</h2>
            <p className="result-count" role="status">
              {listLoading ? 'Đang tìm địa điểm…' : `${places.length} kết quả`}
            </p>
          </div>

          <FilterForm
            onSearch={setFilters}
            loading={listLoading}
            catalogue={catalogue}
          />

          {listLoading ? (
            <p className="empty-state" role="status">
              Đang tải địa điểm…
            </p>
          ) : listError ? (
            <p className="error" role="alert">
              {listError}
            </p>
          ) : places.length === 0 ? (
            <div className="empty-state">
              <h3>Chưa tìm thấy điểm dừng phù hợp</h3>
              <p>Thử thay đổi loại địa điểm, khu vực hoặc mức giá.</p>
            </div>
          ) : (
            <ul className="places">
              {places.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  onClick={() => setSelectedId(place.id)}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {accessToken && <MyPlacesSection token={accessToken} />}

      <footer className="credits">
        Dữ liệu địa điểm:{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>{' '}
        ·{' '}
        <a
          href="https://commons.wikimedia.org"
          target="_blank"
          rel="noreferrer"
        >
          Wikimedia Commons
        </a>{' '}
        · Thời tiết:{' '}
        <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
      </footer>
    </main>
  );
}

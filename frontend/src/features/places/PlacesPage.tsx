import { useEffect, useRef, useState } from 'react';
import {
  listPlaces,
  getPlace,
  type PlaceDetail,
  type PlaceFilters,
  type PlacePreview,
} from '../../api/places';
import PlaceDetailView from './PlaceDetailView';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../utils/labels';

const PRICE_LEVELS = [1, 2, 3, 4] as const;

function FilterForm({
  onSearch,
  loading,
}: {
  onSearch: (f: PlaceFilters) => void;
  loading: boolean;
}) {
  const [type, setType] = useState('');
  const [district, setDistrict] = useState('');
  const [priceLevel, setPriceLevel] = useState('');
  const [openNow, setOpenNow] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const filters: PlaceFilters = {};
    if (type.trim()) filters.type = type.trim();
    if (district.trim()) filters.district = district.trim();
    if (priceLevel)
      filters.priceLevel = Number(priceLevel) as (typeof PRICE_LEVELS)[number];
    if (openNow) filters.openNow = true;
    onSearch(filters);
  }

  function handleReset() {
    setType('');
    setDistrict('');
    setPriceLevel('');
    setOpenNow(false);
    onSearch({});
  }

  return (
    <form className="filter-form" onSubmit={handleSubmit} onReset={handleReset}>
      <div className="filter-row">
        <div className="filter-group">
          <label htmlFor="filter-type">Loại</label>
          <input
            id="filter-type"
            type="text"
            placeholder="cafe, museum…"
            value={type}
            onChange={(e) => setType(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filter-district">Quận</label>
          <input
            id="filter-district"
            type="text"
            placeholder="district-1…"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          />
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
                {'★'.repeat(n)}
                {'☆'.repeat(4 - n)}
              </option>
            ))}
          </select>
        </div>
        <label className="filter-check">
          <input
            type="checkbox"
            checked={openNow}
            onChange={(e) => setOpenNow(e.target.checked)}
          />
          Đang mở cửa
        </label>
      </div>
      <div className="filter-actions">
        <button type="submit" disabled={loading}>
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
  return (
    <li>
      <button className="place-card" onClick={onClick}>
        <span className="place-type">{typeLabel(place.type)}</span>
        <h3>{place.name}</h3>
        <p>
          {districtLabel(place.district)} ·{' '}
          {place.indoor ? 'Trong nhà' : 'Ngoài trời'}
        </p>
        <p>
          {PRICE_LEVEL_LABEL[place.priceLevel]}
          {place.ticketPriceVnd > 0 && (
            <span className="ticket-badge">
              {' '}
              · {place.ticketPriceVnd.toLocaleString('vi-VN')} ₫
            </span>
          )}
        </p>
      </button>
    </li>
  );
}

export default function PlacesPage() {
  const [filters, setFilters] = useState<PlaceFilters>({});
  const [places, setPlaces] = useState<PlacePreview[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true);
    setListError('');
    listPlaces(filters, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setPlaces(items);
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
    <main>
      <header>
        <p className="eyebrow">AI Travel Planner</p>
        <h1>Khám phá địa điểm</h1>
        <p className="intro">Dữ liệu mô phỏng để phát triển prototype PA3.</p>
      </header>

      {showDetail ? (
        <section aria-labelledby="detail-heading" aria-busy={detailLoading}>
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
            />
          ) : null}
        </section>
      ) : (
        <section aria-labelledby="places-heading" aria-busy={listLoading}>
          <div className="section-heading">
            <h2 id="places-heading">Danh sách địa điểm</h2>
          </div>

          <FilterForm onSearch={setFilters} loading={listLoading} />

          {listLoading ? (
            <p role="status">Đang tải địa điểm…</p>
          ) : listError ? (
            <p className="error" role="alert">
              {listError}
            </p>
          ) : places.length === 0 ? (
            <p>Không tìm thấy địa điểm phù hợp.</p>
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

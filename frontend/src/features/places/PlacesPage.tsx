import { useEffect, useRef, useState } from 'react';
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
const PAGE_SIZE = 24;

/** Lets "bao tang" find "Bảo tàng". Display search only; never sent to the API. */
function plain(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

function FilterForm({
  onSearch,
  catalogue,
}: {
  onSearch: (f: PlaceFilters) => void;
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

  function apply(
    change: Partial<{
      type: string;
      district: string;
      priceLevel: string;
      openMode: 'any' | 'now' | 'at';
      openAt: string;
    }>,
  ) {
    const next = { type, district, priceLevel, openMode, openAt, ...change };
    setType(next.type);
    setDistrict(next.district);
    setPriceLevel(next.priceLevel);
    setOpenMode(next.openMode);
    setOpenAt(next.openAt);
    // A half-typed date is not a filter yet; keep the current results.
    if (next.openMode === 'at' && !next.openAt) return;
    const filters: PlaceFilters = {};
    if (next.type) filters.type = next.type;
    if (next.district) filters.district = next.district;
    if (next.priceLevel)
      filters.priceLevel = Number(
        next.priceLevel,
      ) as (typeof PRICE_LEVELS)[number];
    if (next.openMode === 'now') filters.openNow = true;
    if (next.openMode === 'at') filters.openAt = next.openAt;
    onSearch(filters);
  }
  const active = !!type || !!district || !!priceLevel || openMode !== 'any';

  function handleReset() {
    setType('');
    setDistrict('');
    setPriceLevel('');
    setOpenMode('any');
    onSearch({});
  }

  return (
    <form
      className="filter-form"
      aria-label="Bộ lọc địa điểm"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="filter-row">
        <div className="filter-group">
          <label htmlFor="filter-type">Loại</label>
          <select
            id="filter-type"
            value={type}
            onChange={(e) => apply({ type: e.target.value })}
          >
            <option value="">Tất cả loại</option>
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
            onChange={(e) => apply({ district: e.target.value })}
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
            onChange={(e) => apply({ priceLevel: e.target.value })}
          >
            <option value="">Mọi mức giá</option>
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
              apply({ openMode: e.target.value as 'any' | 'now' | 'at' })
            }
          >
            <option value="any">Mọi giờ</option>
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
              onChange={(e) => apply({ openAt: e.target.value })}
            />
          </div>
        )}
      </div>
      {active && (
        <button type="button" className="button-text" onClick={handleReset}>
          Xóa bộ lọc
        </button>
      )}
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
        <span className={open ? 'open-badge' : 'open-badge closed'}>
          {open ? 'Đang mở' : 'Đang đóng'}
        </span>
        <div className="place-card-top">
          <span className="place-type">{typeLabel(place.type)}</span>
          <span className="place-setting">
            {place.indoor ? 'Trong nhà' : 'Ngoài trời'}
          </span>
        </div>
        <h3>{place.name}</h3>
        <p className="place-location">
          {districtLabel(place.district)}
          {place.typicalDurationMinutes
            ? ` · ghé khoảng ${place.typicalDurationMinutes} phút`
            : ''}
        </p>
        <p className="place-card-bottom">
          <strong>{PRICE_LEVEL_LABEL[place.priceLevel]}</strong>
          {place.ticketPriceVnd > 0 && (
            <span>Vé {place.ticketPriceVnd.toLocaleString('vi-VN')} ₫</span>
          )}
        </p>
      </button>
    </li>
  );
}

function MyPlacesSection({
  token,
  onOpen,
}: {
  readonly token: string;
  readonly onOpen: (placeId: string) => void;
}) {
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
  if (!mine) return <output>Đang tải địa điểm của bạn…</output>;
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
                <button
                  type="button"
                  className="button-text"
                  onClick={() => onOpen(place.id)}
                >
                  {place.name}
                </button>
                <span>{new Date(checkedInAt).toLocaleDateString('vi-VN')}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="empty-state">Bạn chưa check-in địa điểm nào.</p>
      )}
      <h3>Muốn đi ({mine.wantToGo.length})</h3>
      {mine.wantToGo.length > 0 ? (
        <ul className="visited-place-list">
          {mine.wantToGo.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                className="button-text"
                onClick={() => onOpen(place.id)}
              >
                {place.name}
              </button>
              <span>
                {typeLabel(place.type)} · {districtLabel(place.district)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">
          Mở một địa điểm và bấm “Muốn đi” để lưu vào đây.
        </p>
      )}
    </section>
  );
}

export default function PlacesPage({
  accessToken = null,
  onSignIn,
}: {
  readonly accessToken?: string | null;
  readonly onSignIn?: () => void;
}) {
  const [filters, setFilters] = useState<PlaceFilters>({});
  const [places, setPlaces] = useState<PlacePreview[]>([]);
  const [catalogue, setCatalogue] = useState<PlacePreview[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE);
  // Where the list was when a place was opened, to return there afterwards.
  const listScroll = useRef(0);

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
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = places.filter((place) => {
    const text = plain(
      `${place.name} ${typeLabel(place.type)} ${districtLabel(place.district)}`,
    );
    return words.every((word) => text.includes(word));
  });
  // One photo per kind of place, so the header shows the range on offer.
  const heroPhotos = [
    ...new Map(
      catalogue
        .filter((place) => place.image)
        .map((place) => [place.type, place]),
    ).values(),
  ].slice(0, 3);

  function openPlace(id: string) {
    listScroll.current = window.scrollY;
    setSelectedId(id);
    window.scrollTo(0, 0);
  }
  function closePlace() {
    setSelectedId(null);
    requestAnimationFrame(() => window.scrollTo(0, listScroll.current));
  }

  return (
    <main className="places-page">
      {!showDetail && (
        <header className="places-hero">
          <div className="places-hero-inner">
            <div>
              <h1>
                Hôm nay đi{'\u00a0'}đâu ở Sài{'\u00a0'}Gòn?
              </h1>
              <p>
                Chọn trong {catalogue.length || 'các'} địa điểm đã kiểm tra, rồi
                lập lịch cùng nhóm.
              </p>
              <label className="hero-search">
                <span className="sr-only">Tìm địa điểm theo tên</span>
                <input
                  type="search"
                  placeholder="Tìm bảo tàng, cà phê, Quận 3…"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setShown(PAGE_SIZE);
                  }}
                />
              </label>
            </div>
            <div className="hero-photos" aria-label="Một vài địa điểm">
              {heroPhotos.map((place) => (
                <button
                  type="button"
                  key={place.id}
                  aria-label={`Xem chi tiết ${place.name}`}
                  onClick={() => openPlace(place.id)}
                >
                  <PlacePhoto place={place} />
                </button>
              ))}
            </div>
          </div>
        </header>
      )}

      {showDetail ? (
        <section aria-label="Chi tiết địa điểm" aria-busy={detailLoading}>
          {detailLoading ? (
            <p role="status">Đang tải…</p>
          ) : detailError ? (
            <>
              <p className="error" role="alert">
                {detailError}
              </p>
              <button onClick={closePlace}>← Danh sách địa điểm</button>
            </>
          ) : detail ? (
            <PlaceDetailView
              place={detail}
              onBack={closePlace}
              accessToken={accessToken}
              onSignIn={onSignIn}
            />
          ) : null}
        </section>
      ) : (
        <section aria-labelledby="places-heading" aria-busy={listLoading}>
          <div className="section-heading">
            <h2 id="places-heading">Danh sách địa điểm</h2>
            <p className="result-count" role="status">
              {listLoading ? 'Đang tìm địa điểm…' : `${matches.length} kết quả`}
            </p>
          </div>

          <FilterForm
            onSearch={(next) => {
              setFilters(next);
              setShown(PAGE_SIZE);
            }}
            catalogue={catalogue}
          />

          {listLoading && !places.length ? (
            <p className="empty-state" role="status">
              Đang tải địa điểm…
            </p>
          ) : listError ? (
            <p className="error" role="alert">
              {listError}
            </p>
          ) : matches.length === 0 ? (
            <div className="empty-state">
              <h3>Chưa tìm thấy điểm dừng phù hợp</h3>
              <p>Thử từ khóa khác, hoặc bỏ bớt loại, khu vực và mức giá.</p>
            </div>
          ) : (
            <>
              <ul className="places">
                {matches.slice(0, shown).map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    onClick={() => openPlace(place.id)}
                  />
                ))}
              </ul>
              {matches.length > shown && (
                <div className="load-more">
                  <button
                    type="button"
                    onClick={() => setShown((count) => count + PAGE_SIZE)}
                  >
                    Xem thêm {Math.min(PAGE_SIZE, matches.length - shown)} địa
                    điểm
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {accessToken && !showDetail && (
        <MyPlacesSection token={accessToken} onOpen={openPlace} />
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

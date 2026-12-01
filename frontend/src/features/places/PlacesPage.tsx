import { useEffect, useState } from 'react';
import { listPlaces, type PlacePreview } from '../../api/places';

export default function PlacesPage() {
  const [places, setPlaces] = useState<PlacePreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    async function load() {
      try {
        const items = await listPlaces(controller.signal);
        if (!controller.signal.aborted) setPlaces(items);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : 'Không tải được địa điểm.',
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt]);

  return (
    <main>
      <header>
        <p className="eyebrow">AI Travel Planner</p>
        <h1>Khám phá địa điểm</h1>
        <p className="intro">Dữ liệu mô phỏng để phát triển prototype PA3.</p>
      </header>

      <section aria-labelledby="places-heading" aria-busy={loading}>
        <div className="section-heading">
          <h2 id="places-heading">Danh sách địa điểm</h2>
          <button disabled={loading} onClick={() => setAttempt((n) => n + 1)}>
            Tải lại
          </button>
        </div>

        {loading ? (
          <p role="status">Đang tải địa điểm…</p>
        ) : error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : places.length === 0 ? (
          <p>Chưa có địa điểm.</p>
        ) : (
          <ul className="places">
            {places.map((place) => (
              <li key={place.id}>
                <span className="place-type">{place.type}</span>
                <h3>{place.name}</h3>
                <p>
                  {place.district} · Mức giá {place.priceLevel}/4
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

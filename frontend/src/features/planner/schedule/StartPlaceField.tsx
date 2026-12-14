import { useState } from 'react';
import type { PlacePreview } from '../../../api/places';

// Accent-insensitive so "ben thanh" finds "Bến Thành".
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

export default function StartPlaceField({
  places,
  value,
  onChange,
  mapPlace,
}: {
  places: PlacePreview[];
  value: string;
  onChange: (id: string) => void;
  mapPlace?: PlacePreview;
}) {
  const [query, setQuery] = useState('');
  const needle = fold(query.trim());
  const matches = places.filter((place) => fold(place.name).includes(needle));
  const current = places.find((place) => place.id === value);
  // Keep the chosen place listed even when the search hides it.
  const options =
    current && !matches.includes(current) ? [current, ...matches] : matches;
  return (
    <div className="start-place-field">
      <label>
        Tìm điểm xuất phát
        <input
          type="search"
          value={query}
          placeholder="Gõ tên địa điểm"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            if (matches[0]) onChange(matches[0].id);
          }}
        />
      </label>
      <label>
        Điểm xuất phát
        <select
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Chọn điểm xuất phát</option>
          {options.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </select>
      </label>
      <small role="status">
        {needle ? `${matches.length} địa điểm khớp “${query.trim()}”` : ''}
      </small>
      {mapPlace && mapPlace.id !== value && (
        <button type="button" onClick={() => onChange(mapPlace.id)}>
          Xuất phát từ {mapPlace.name} (đang chọn trên bản đồ)
        </button>
      )}
    </div>
  );
}

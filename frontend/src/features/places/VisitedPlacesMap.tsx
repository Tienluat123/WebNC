import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { placePin } from '../../utils/placePin';
import type { PlacePreview } from '../../api/places';

const CENTER: L.LatLngTuple = [10.777, 106.697];

export default function VisitedPlacesMap({
  places,
}: {
  readonly places: PlacePreview[];
}) {
  const element = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!element.current) return;
    const map = L.map(element.current, {
      zoomControl: true,
      minZoom: 9,
      maxZoom: 19,
    }).setView(CENTER, 13);
    const tiles = L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(map);
    tiles.on('tileerror', () => setTileError(true));
    setMap(map);
    return () => {
      map.remove();
      setMap(null);
    };
  }, []);

  useEffect(() => {
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const located = places.filter((place) => place.location);
    for (const place of located) {
      const point = place.location!;
      const popup = document.createElement('strong');
      popup.textContent = place.name;
      L.marker([point.latitude, point.longitude], { icon: placePin })
        .bindPopup(popup)
        .addTo(layer);
    }
    if (located.length === 1 && located[0].location) {
      const point = located[0].location;
      map.setView([point.latitude, point.longitude], 15, { animate: false });
    } else if (located.length > 1) {
      map.fitBounds(
        L.latLngBounds(
          located.map((place) => [
            place.location!.latitude,
            place.location!.longitude,
          ]),
        ),
        { padding: [32, 32], maxZoom: 15, animate: false },
      );
    }
    return () => {
      map.removeLayer(layer);
    };
  }, [map, places]);

  return (
    <div className="visited-map-shell">
      <div
        ref={element}
        className="visited-map"
        aria-label="Bản đồ những nơi bạn đã check-in"
      />
      {tileError && (
        <output className="map-offline">
          Chưa tải được nền bản đồ; các địa điểm vẫn hiện trong danh sách.
        </output>
      )}
    </div>
  );
}

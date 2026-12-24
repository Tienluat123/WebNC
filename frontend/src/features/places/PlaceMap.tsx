import { useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { placePin } from '../../utils/placePin';
import type { PlaceDetail } from '../../api/places';

export default function PlaceMap({ place }: { readonly place: PlaceDetail }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!container.current || !place.location) return;
    const { latitude, longitude } = place.location;
    const instance = L.map(container.current, {
      scrollWheelZoom: false,
      attributionControl: true,
    }).setView(
      [latitude, longitude],
      place.location.precision === 'street' ? 14 : 16,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(instance);
    L.marker([latitude, longitude], { icon: placePin })
      .addTo(instance)
      .bindPopup(place.name)
      .openPopup();
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, [place]);

  if (!place.location) return null;
  return (
    <section
      className="detail-panel detail-map-panel"
      aria-labelledby="map-heading"
    >
      <h3 id="map-heading">Bản đồ</h3>
      <div
        ref={container}
        className="place-map"
        aria-label={`Bản đồ ${place.name}`}
      />
      {place.address && <p className="map-address">{place.address}</p>}
    </section>
  );
}

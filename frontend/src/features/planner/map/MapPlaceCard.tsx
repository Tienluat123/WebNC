import type { ReactNode } from 'react';
import type { PlacePreview } from '../../../api/places';
import type { PlannerPlace } from '../../../api/plans';
import { districtLabel, typeLabel } from '../../../utils/labels';
import PlacePhoto from '../../../utils/PlacePhoto';
import { isOpenAt } from '../../../utils/openNow';

export default function MapPlaceCard({
  place,
  metadata,
  error,
  action,
  actionError,
  onClose,
}: {
  place: PlacePreview;
  metadata: PlannerPlace | null;
  error: string;
  action?: ReactNode;
  actionError?: string;
  onClose: () => void;
}) {
  return (
    <section
      className="map-place-detail"
      aria-label={`Thông tin ${place.name}`}
    >
      <button
        type="button"
        className="map-card-close"
        onClick={onClose}
        aria-label="Đóng thông tin địa điểm"
      >
        ×
      </button>
      <div className="map-place-heading">
        <span className="place-type">{typeLabel(place.type)}</span>
        <span>{districtLabel(place.district)}</span>
      </div>
      <h2 aria-live="polite">{place.name}</h2>
      {place.image && <PlacePhoto key={place.id} place={place} links />}
      <div className="map-place-facts">
        <span
          className={
            isOpenAt(place.openingHours) ? 'open-badge' : 'open-badge closed'
          }
        >
          {isOpenAt(place.openingHours) ? 'Đang mở' : 'Đang đóng'}
        </span>
        <span>Vé: {place.ticketPriceVnd.toLocaleString('vi-VN')} ₫</span>
        {place.typicalDurationMinutes && (
          <span>Ghé khoảng {place.typicalDurationMinutes} phút</span>
        )}
      </div>
      {action && <div className="map-place-action">{action}</div>}
      {actionError && (
        <p className="map-action-error" role="alert">
          {actionError}
        </p>
      )}
      <details className="map-menu">
        <summary>Địa chỉ & thực đơn / dịch vụ</summary>
        {place.address && <p className="map-address">{place.address}</p>}
        {place.location?.precision === 'street' && (
          <p className="map-address">Vị trí gần đúng trên tuyến đường.</p>
        )}
        {metadata ? (
          <ul>
            {metadata.menu.map((item) => (
              <li key={item.id}>
                <span>{item.name}</span>
                <strong>{item.priceVnd.toLocaleString('vi-VN')} ₫</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="map-address">{error || 'Đang tải thực đơn…'}</p>
        )}
      </details>
    </section>
  );
}

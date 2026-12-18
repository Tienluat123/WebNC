import type { PlaceDetail } from '../../api/places';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../utils/labels';
import PlacePhoto from '../../utils/PlacePhoto';
import { isOpenAt } from '../../utils/openNow';
import PlaceMap from './PlaceMap';

const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function formatVnd(amount: number): string {
  return amount === 0 ? 'Miễn phí' : `${amount.toLocaleString('vi-VN')} ₫`;
}

interface Props {
  place: PlaceDetail;
  onBack: () => void;
}

export default function PlaceDetailView({ place, onBack }: Props) {
  return (
    <div className="place-detail">
      <button className="back-btn" onClick={onBack}>
        ← Quay lại
      </button>

      <div className="detail-header">
        <PlacePhoto place={place} links />
        <span className="place-type">{typeLabel(place.type)}</span>
        <h2 id="detail-heading">{place.name}</h2>
        <p className="detail-meta">
          {districtLabel(place.district)} ·{' '}
          {place.indoor ? 'Trong nhà' : 'Ngoài trời'} ·{' '}
          {PRICE_LEVEL_LABEL[place.priceLevel]}
        </p>
        <p className="place-facts">
          <span
            className={
              isOpenAt(place.openingHours) ? 'open-badge' : 'open-badge closed'
            }
          >
            {isOpenAt(place.openingHours) ? 'Đang mở' : 'Đang đóng'}
          </span>
          {place.typicalDurationMinutes && (
            <span>Ghé khoảng {place.typicalDurationMinutes} phút</span>
          )}
        </p>
        {place.ticketPriceVnd > 0 && (
          <p className="ticket-price">
            Vé vào cửa: <strong>{formatVnd(place.ticketPriceVnd)}</strong>
          </p>
        )}
      </div>

      <section
        className="detail-panel detail-description"
        aria-labelledby="description-heading"
      >
        <h3 id="description-heading">Mô tả</h3>
        <p>{place.description}</p>
      </section>

      <PlaceMap place={place} />

      <div className="detail-sections">
        <section className="detail-panel" aria-labelledby="hours-heading">
          <h3 id="hours-heading">Giờ mở cửa</h3>
          <table className="hours-table">
            <tbody>
              {place.openingHours.map((day) => (
                <tr key={day.weekday}>
                  <th scope="row">{DAY_NAMES[day.weekday - 1]}</th>
                  <td>
                    {day.intervals.length === 0
                      ? 'Đóng cửa'
                      : day.intervals
                          .map(
                            (iv) =>
                              `${toTime(iv.startMinute)} – ${toTime(iv.endMinute)}`,
                          )
                          .join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="detail-panel" aria-labelledby="menu-heading">
          <h3 id="menu-heading">Thực đơn / Dịch vụ</h3>
          <ul className="menu-list">
            {place.menu.map((item) => (
              <li key={item.id}>
                <span className="menu-item-name">{item.name}</span>
                <span className="menu-item-price">
                  {formatVnd(item.priceVnd)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

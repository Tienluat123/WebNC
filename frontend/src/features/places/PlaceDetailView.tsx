import { useEffect, useState } from 'react';
import type { PlaceDetail } from '../../api/places';
import {
  checkIn,
  getPlaceActivity,
  saveReview,
  setWantToGo,
  type PlaceActivity,
} from '../../api/placeActivity';
import {
  districtLabel,
  typeLabel,
  PRICE_LEVEL_LABEL,
} from '../../utils/labels';
import PlacePhoto from '../../utils/PlacePhoto';
import { isOpenAt, nextChangeText, weekdayAt } from '../../utils/openNow';
import { directionsUrl } from '../../utils/links';
import PlaceMap from './PlaceMap';

const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function formatVnd(amount: number): string {
  return amount === 0 ? 'Miễn phí' : `${amount.toLocaleString('vi-VN')} ₫`;
}

interface Props {
  readonly place: PlaceDetail;
  readonly onBack: () => void;
  readonly accessToken?: string | null;
  readonly onSignIn?: () => void;
}

export default function PlaceDetailView({
  place,
  onBack,
  accessToken,
  onSignIn,
}: Props) {
  const [activity, setActivity] = useState<PlaceActivity | null>(null);
  const [activityError, setActivityError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState('5');
  const [reviewText, setReviewText] = useState('');

  useEffect(() => {
    if (!accessToken) {
      setActivity(null);
      return;
    }
    let cancelled = false;
    getPlaceActivity(accessToken, place.id).then(
      (next) => {
        if (!cancelled) {
          setActivity(next);
          setRating(String(next.review?.rating ?? 5));
          setReviewText(next.review?.text ?? '');
        }
      },
      (err: unknown) => {
        if (!cancelled)
          setActivityError(
            err instanceof Error
              ? err.message
              : 'Không thể tải trạng thái địa điểm.',
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [accessToken, place.id]);

  async function updateActivity(action: () => Promise<unknown>) {
    setBusy(true);
    setActivityError('');
    try {
      await action();
      if (accessToken)
        setActivity(await getPlaceActivity(accessToken, place.id));
    } catch (err) {
      setActivityError(
        err instanceof Error ? err.message : 'Không thể cập nhật địa điểm.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken) return;
    await updateActivity(() =>
      saveReview(
        accessToken,
        place.id,
        { rating: Number(rating), text: reviewText },
        !!activity?.review,
      ),
    );
  }

  const nextChange = nextChangeText(place.openingHours);
  const directions = directionsUrl(place);

  return (
    <div className="place-detail">
      <button className="back-btn" onClick={onBack}>
        ← Danh sách địa điểm
      </button>

      <div className="detail-header">
        <PlacePhoto place={place} links />
        <div className="detail-summary">
          <span className="place-type">{typeLabel(place.type)}</span>
          <h1 id="detail-heading">{place.name}</h1>
          <p className="tags detail-meta">
            <span>{districtLabel(place.district)}</span>
            <span>{place.indoor ? 'Trong nhà' : 'Ngoài trời'}</span>
            <span>{PRICE_LEVEL_LABEL[place.priceLevel]}</span>
          </p>
          <p className="place-facts">
            <span
              className={
                isOpenAt(place.openingHours)
                  ? 'open-badge'
                  : 'open-badge closed'
              }
            >
              {isOpenAt(place.openingHours) ? 'Đang mở' : 'Đang đóng'}
            </span>
            {nextChange && <span className="next-change">{nextChange}</span>}
            {place.typicalDurationMinutes && (
              <span>Ghé khoảng {place.typicalDurationMinutes} phút</span>
            )}
          </p>
          {place.ticketPriceVnd > 0 && (
            <p className="ticket-price">
              Vé vào cửa: <strong>{formatVnd(place.ticketPriceVnd)}</strong>
            </p>
          )}
          <div className="place-actions">
            {!accessToken && onSignIn && (
              <button type="button" onClick={onSignIn}>
                Đăng nhập để lưu và check-in
              </button>
            )}
            {accessToken && (
              <>
                <button
                  type="button"
                  className={activity?.wantToGo ? 'button-primary' : ''}
                  disabled={busy || !activity}
                  onClick={() =>
                    updateActivity(() =>
                      setWantToGo(accessToken, place.id, !activity?.wantToGo),
                    )
                  }
                >
                  {activity?.wantToGo ? 'Bỏ khỏi muốn đi' : 'Muốn đi'}
                </button>
                <button
                  type="button"
                  className={activity?.checkedInAt ? 'button-primary' : ''}
                  disabled={busy || !activity || !!activity.checkedInAt}
                  onClick={() =>
                    updateActivity(() => checkIn(accessToken, place.id))
                  }
                >
                  {activity?.checkedInAt ? 'Đã check-in' : 'Check-in tại đây'}
                </button>
              </>
            )}
            {directions && (
              <a
                className="button-link"
                href={directions}
                target="_blank"
                rel="noreferrer"
              >
                Chỉ đường
              </a>
            )}
          </div>
        </div>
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
                <tr
                  key={day.weekday}
                  aria-current={
                    day.weekday === weekdayAt() ? 'date' : undefined
                  }
                >
                  <th scope="row">{DAY_NAMES[day.weekday - 1]}</th>
                  <td>
                    <span>
                      {day.intervals.length === 0
                        ? 'Đóng cửa'
                        : day.intervals
                            .map(
                              (iv) =>
                                `${toTime(iv.startMinute)} – ${toTime(iv.endMinute)}`,
                            )
                            .join(', ')}
                    </span>
                    {day.weekday === weekdayAt() && (
                      <span className="today-badge">Hôm nay</span>
                    )}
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
        {accessToken && activity && !activity.checkedInAt && (
          <section className="detail-panel" aria-labelledby="review-heading">
            <h3 id="review-heading">Đánh giá</h3>
            <p>
              Bạn chưa thể đánh giá nơi này. Hãy check-in trước, rồi viết nhận
              xét.
            </p>
          </section>
        )}
        {accessToken && activity?.checkedInAt && (
          <section className="detail-panel" aria-labelledby="review-heading">
            <h3 id="review-heading">Đánh giá sau check-in</h3>
            <form className="review-form" onSubmit={submitReview}>
              <label htmlFor="review-rating">Số sao</label>
              <select
                id="review-rating"
                value={rating}
                onChange={(event) => setRating(event.target.value)}
              >
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} sao
                  </option>
                ))}
              </select>
              <label htmlFor="review-text">Nhận xét</label>
              <textarea
                id="review-text"
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                maxLength={2000}
                required
                rows={4}
              />
              <button className="button-primary" type="submit" disabled={busy}>
                {activity.review ? 'Cập nhật đánh giá' : 'Lưu đánh giá'}
              </button>
            </form>
          </section>
        )}
      </div>
      {activityError && (
        <p className="error" role="alert">
          {activityError}
        </p>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  createObservabilityClient,
  type SloHistory,
} from '../../api/observability';

const time = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(value));
const delivery = {
  pending: 'Đang chờ xác nhận gửi',
  sent: 'Máy chủ email đã chấp nhận',
  failed: 'Gửi thất bại',
};
const status = { met: 'Đạt', missed: 'Không đạt', insufficient: 'Chưa đủ mẫu' };

export default function AlertHistory({
  token,
  refresh,
}: Readonly<{ token: string; refresh: number }>) {
  const [data, setData] = useState<SloHistory | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    createObservabilityClient(token)
      .alerts(controller.signal)
      .then(
        (value) => {
          if (!controller.signal.aborted) {
            setData(value);
            setLoading(false);
          }
        },
        (cause) => {
          if (!controller.signal.aborted) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Chưa tải được lịch sử cảnh báo.',
            );
            setLoading(false);
          }
        },
      );
    return () => controller.abort();
  }, [token, refresh]);
  return (
    <section className="obs-alerts" aria-label="SLO và lịch sử cảnh báo">
      <h2>SLO và cảnh báo</h2>
      <p>
        Ít nhất 90% lượt gọi model thành công trong 60 giây, trên cửa sổ 1 giờ
        và tối thiểu 5 mẫu. Kiểm tra mỗi 15 phút; không tính thời gian thao tác
        của người dùng.
      </p>
      {loading && <output>Đang tải lịch sử cảnh báo…</output>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && (
        <>
          {data.lastCheck ? (
            <div
              className={
                data.lastCheck.status === 'missed'
                  ? 'obs-warning'
                  : 'obs-slo-check'
              }
            >
              <strong>
                {status[data.lastCheck.status]} · {data.lastCheck.good}/
                {data.lastCheck.samples} mẫu đạt
              </strong>
              <p>
                Kiểm tra lúc {time(data.lastCheck.checkedAt)} · Cửa sổ{' '}
                {time(data.lastCheck.windowStart)} —{' '}
                {time(data.lastCheck.windowEnd)}
              </p>
              {!data.lastCheck.deliveryConfigured && (
                <p>Chưa cấu hình gửi email cho lần kiểm tra này.</p>
              )}
              {Date.now() - Date.parse(data.lastCheck.checkedAt) >
                35 * 60_000 && (
                <p className="error">
                  Kết quả đã cũ hơn 35 phút. Cần kiểm tra job định kỳ.
                </p>
              )}
            </div>
          ) : (
            <p>
              Chưa có lần kiểm tra định kỳ nào. Trạng thái SLO chưa được xác
              định.
            </p>
          )}
          <h3>20 cảnh báo gần nhất</h3>
          {data.alerts.length ? (
            <ol className="obs-alert-list">
              {data.alerts.map((alert) => (
                <li key={alert.id}>
                  <strong>
                    {alert.intentional
                      ? 'INTENTIONAL TEST — kiểm tra có chủ đích'
                      : 'SLO không đạt'}
                  </strong>
                  <p>
                    {delivery[alert.status]} · {alert.check.good}/
                    {alert.check.samples} mẫu đạt
                  </p>
                  <p>
                    Kiểm tra: {time(alert.check.checkedAt)}
                    {alert.sentAt &&
                      ` · Chấp nhận email: ${time(alert.sentAt)}`}
                  </p>
                  <code>{alert.id}</code>
                </li>
              ))}
            </ol>
          ) : (
            <p>Chưa có cảnh báo được ghi nhận.</p>
          )}
          <p className="obs-note">
            Giờ Việt Nam. “Đã chấp nhận” là phản hồi từ máy chủ email; chưa xác
            nhận người nhận đã đọc. Cảnh báo thử không phải sự cố đo được.
          </p>
        </>
      )}
    </section>
  );
}

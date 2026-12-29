import { useEffect, useState } from 'react';
import {
  createObservabilityClient,
  type SloHistory,
} from '../../api/observability';
import Meter from './Meter';

const time = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(value));
const delivery = {
  pending: 'Đang chờ gửi email',
  sent: 'Đã gửi email',
  failed: 'Email gửi lỗi',
};
const status = { met: 'Đạt', missed: 'Không đạt', insufficient: 'Chưa đủ mẫu' };

const tone = { met: 'obs-good', missed: 'obs-bad', insufficient: '' };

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
    <section
      className="obs-panel obs-alerts"
      aria-label="SLO và lịch sử cảnh báo"
    >
      <div>
        <h2>SLO model</h2>
        <p>90% lượt gọi model xong trong 60 giây</p>
        {loading && <output>Đang tải lịch sử cảnh báo…</output>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {data && !data.lastCheck && (
          <p className="obs-empty">Chưa có lần kiểm tra định kỳ nào.</p>
        )}
        {data?.lastCheck && (
          <div className="obs-slo" data-status={data.lastCheck.status}>
            <p className="obs-slo-result">
              <strong>
                {data.lastCheck.good}/{data.lastCheck.samples}
              </strong>{' '}
              lượt đạt{' '}
              <span className={`obs-badge ${tone[data.lastCheck.status]}`}>
                {status[data.lastCheck.status]}
              </span>
            </p>
            {data.lastCheck.goodShare !== null && (
              <Meter share={data.lastCheck.goodShare} />
            )}
            <p
              title={`Từ ${time(data.lastCheck.windowStart)} đến ${time(data.lastCheck.windowEnd)}`}
            >
              Kiểm tra lúc {time(data.lastCheck.checkedAt)}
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
        )}
      </div>
      <div>
        <h2>20 cảnh báo gần nhất</h2>
        {data && !data.alerts.length && (
          <p className="obs-empty">Chưa có cảnh báo được ghi nhận.</p>
        )}
        {data && data.alerts.length > 0 && (
          <ol className="obs-alert-list obs-scroll">
            {data.alerts.map((alert) => (
              <li key={alert.id}>
                <details>
                  <summary>
                    <span
                      className={`obs-badge ${alert.intentional ? '' : 'obs-bad'}`}
                    >
                      {alert.intentional
                        ? 'INTENTIONAL TEST (thử có chủ đích)'
                        : 'SLO không đạt'}
                    </span>
                    <span>
                      <strong>
                        {alert.check.good}/{alert.check.samples}
                      </strong>{' '}
                      lượt đạt
                    </span>
                    <span
                      className={`obs-badge ${alert.status === 'failed' ? 'obs-bad' : alert.status === 'sent' ? 'obs-good' : ''}`}
                    >
                      {delivery[alert.status]}
                    </span>
                    <time dateTime={alert.createdAt}>
                      {time(alert.createdAt)}
                    </time>
                  </summary>
                  <dl className="obs-facts">
                    <div>
                      <dt>Kiểm tra lúc</dt>
                      <dd>{time(alert.check.checkedAt)}</dd>
                    </div>
                    {alert.sentAt && (
                      <div>
                        <dt>Máy chủ email nhận lúc</dt>
                        <dd>{time(alert.sentAt)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Mã cảnh báo</dt>
                      <dd>
                        <code>{alert.id}</code>
                      </dd>
                    </div>
                  </dl>
                </details>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

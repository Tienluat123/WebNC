import { useEffect, useRef, useState } from 'react';
import {
  createCompanionsClient,
  type CompanionList,
  type CompanionCandidate,
  type Interest,
  type ReportReason,
} from '../../api/companions';
import { INTERESTS } from '../../../../backend/src/companions/schemas.js';
import './companions.css';

function CompanionCard({
  person,
  score,
  busy,
  block,
  report,
}: Readonly<{
  person: CompanionCandidate;
  score?: number;
  busy: boolean;
  block: () => void;
  report: (reason: ReportReason) => void;
}>) {
  const [reason, setReason] = useState<ReportReason>('spam');
  return (
    <li className="companion-card">
      <div className="companion-card-heading">
        <h3>Bạn đồng hành {person.id.slice(0, 8)}</h3>
        <span className="companion-score">
          {score === undefined ? 'Chưa chấm điểm' : `Điểm AI: ${score}/100`}
        </span>
      </div>
      <ul className="companion-tags" aria-label="Sở thích đã chia sẻ">
        {person.interests.map((interest) => (
          <li key={interest}>{INTERESTS[interest]}</li>
        ))}
      </ul>
      <div className="companion-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              window.confirm(
                'Chặn sẽ ẩn hai người khỏi danh sách của nhau. Xác nhận chặn?',
              )
            )
              block();
          }}
        >
          Chặn
        </button>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            report(reason);
          }}
        >
          <label>
            Lý do báo cáo{' '}
            <select
              value={reason}
              disabled={busy}
              onChange={(event) =>
                setReason(event.target.value as ReportReason)
              }
            >
              <option value="spam">Spam / quấy rối</option>
              <option value="inappropriate">Không phù hợp</option>
              <option value="other">Khác</option>
            </select>
          </label>
          <button type="submit" disabled={busy}>
            Báo cáo và ẩn
          </button>
        </form>
      </div>
    </li>
  );
}

export default function Companions({
  token,
  active,
}: Readonly<{ token: string; active: boolean }>) {
  const [data, setData] = useState<CompanionList | null>(null);
  const [selected, setSelected] = useState<Interest[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [operation, setOperation] = useState<
    'loading' | 'saving' | 'scoring' | null
  >('loading');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const api = createCompanionsClient(token);
  const busy = operation !== null;
  function apply(value: CompanionList) {
    setData(value);
    setSelected(value.self.interests);
  }
  useEffect(() => {
    if (!active) return;
    const request = new AbortController();
    controller.current = request;
    setOperation('loading');
    setError('');
    setData(null);
    setScores({});
    createCompanionsClient(token)
      .list(request.signal)
      .then(
        (value) => {
          if (!request.signal.aborted) {
            apply(value);
            setOperation(null);
          }
        },
        (cause) => {
          if (!request.signal.aborted) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Chưa tải được danh sách.',
            );
            setOperation(null);
          }
        },
      );
    return () => request.abort();
  }, [token, active, refresh]);

  async function mutate(
    work: (signal: AbortSignal) => Promise<unknown>,
    success: string,
  ) {
    const signal = controller.current?.signal;
    if (!signal || signal.aborted) return;
    setOperation('saving');
    setError('');
    setMessage('');
    try {
      await work(signal);
      if (signal.aborted) return;
      setData(null);
      setScores({});
      const fresh = await api.list(signal);
      if (!signal.aborted) {
        apply(fresh);
        setMessage(success);
      }
    } catch (cause) {
      if (!signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Chưa cập nhật được. Làm mới để xác nhận trạng thái.',
        );
    } finally {
      if (!signal.aborted) setOperation(null);
    }
  }
  async function score() {
    const signal = controller.current?.signal;
    if (!signal || signal.aborted) return;
    setOperation('scoring');
    setError('');
    setMessage('');
    setScores({});
    try {
      const result = await api.scores(signal);
      const fresh = await api.list(signal);
      if (!signal.aborted) {
        apply(fresh);
        setScores(
          Object.fromEntries(result.scores.map((row) => [row.id, row.score])),
        );
      }
    } catch (cause) {
      if (!signal.aborted) {
        setError(
          cause instanceof Error ? cause.message : 'Chưa chấm điểm được.',
        );
        try {
          const fresh = await api.list(signal);
          if (!signal.aborted) apply(fresh);
        } catch {
          if (!signal.aborted) setData(null);
        }
      }
    } finally {
      if (!signal.aborted) setOperation(null);
    }
  }
  const dirty =
    !!data &&
    (selected.length !== data.self.interests.length ||
      selected.some((id) => !data.self.interests.includes(id)));
  return (
    <section
      className="group-card group-section companions"
      aria-label="Tìm bạn đồng hành"
    >
      <h2>Tìm bạn đồng hành</h2>
      <p>
        Chọn các sở thích muốn chia sẻ. Danh sách dùng bí danh và chỉ hiện người
        đã bật tham gia; AI chỉ nhận các nhãn sở thích, không nhận tên hay
        email.
      </p>
      {operation === 'loading' && <output>Đang tải bạn đồng hành…</output>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && <output className="companions-message">{message}</output>}
      {data && (
        <>
          <fieldset className="companion-interests" disabled={busy}>
            <legend>Sở thích chia sẻ khi tìm bạn</legend>
            {Object.entries(INTERESTS).map(([code, label]) => (
              <label key={code}>
                <input
                  type="checkbox"
                  checked={selected.includes(code as Interest)}
                  onChange={() =>
                    setSelected((current) =>
                      current.includes(code as Interest)
                        ? current.filter((id) => id !== code)
                        : [...current, code as Interest],
                    )
                  }
                />{' '}
                {label}
              </label>
            ))}
          </fieldset>
          <div className="companion-consent">
            <label>
              <input
                type="checkbox"
                checked={data.self.enabled}
                disabled={busy || (!data.self.enabled && !selected.length)}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  void mutate(
                    (signal) =>
                      api.save({ enabled, interests: selected }, signal),
                    enabled
                      ? 'Đã bật tìm bạn đồng hành.'
                      : 'Đã tắt hiển thị hồ sơ tìm bạn.',
                  );
                }}
              />{' '}
              Hiển thị hồ sơ sở thích trong danh sách tìm bạn
            </label>
            <button
              type="button"
              disabled={
                busy || !dirty || (data.self.enabled && !selected.length)
              }
              onClick={() => {
                void mutate(
                  (signal) =>
                    api.save(
                      { enabled: data.self.enabled, interests: selected },
                      signal,
                    ),
                  'Đã lưu sở thích chia sẻ.',
                );
              }}
            >
              Lưu sở thích
            </button>
          </div>
          {!selected.length && (
            <p className="budget-note">
              Chọn ít nhất một sở thích trước khi bật tham gia.
            </p>
          )}
          {dirty && (
            <p className="budget-note">Lưu sở thích trước khi chấm điểm AI.</p>
          )}
          {data.self.enabled && (
            <>
              <div className="companion-actions">
                <button
                  type="button"
                  className="button-primary"
                  disabled={busy || dirty || !data.candidates.length}
                  onClick={() => {
                    void score();
                  }}
                >
                  {operation === 'scoring' ? 'Đang chấm điểm…' : 'Chấm điểm AI'}
                </button>
                <span>
                  AI chỉ chạy khi bấm chấm điểm. Điểm là gợi ý theo sở thích.
                </span>
              </div>
              {data.candidates.length ? (
                <ul className="companion-list">
                  {data.candidates.map((person) => (
                    <CompanionCard
                      key={person.id}
                      person={person}
                      score={scores[person.id]}
                      busy={busy}
                      block={() => {
                        void mutate(
                          (signal) => api.block(person.id, signal),
                          'Đã chặn và ẩn hai chiều.',
                        );
                      }}
                      report={(reason) => {
                        void mutate(
                          (signal) => api.report(person.id, reason, signal),
                          'Đã ghi báo cáo và ẩn người này khỏi danh sách.',
                        );
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <p>Chưa có người khác đang hiển thị. Có thể làm mới sau.</p>
              )}
            </>
          )}
        </>
      )}
      <button
        type="button"
        className="button-text"
        disabled={busy}
        onClick={() => setRefresh((value) => value + 1)}
      >
        Làm mới danh sách
      </button>
    </section>
  );
}

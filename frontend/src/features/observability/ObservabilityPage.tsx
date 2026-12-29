import { reportKindLabels, type StopReport } from '../../api/reports';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createObservabilityClient,
  ObservabilityError,
  type DashboardResult,
  type TraceResult,
} from '../../api/observability';
import type { TraceEvent } from '../../../../backend/src/observability/dashboard-types';
import {
  countSteps,
  durationShare,
  longestStep,
  stepDuration,
  stepKind,
  stepLabels,
} from '../../utils/traceSteps';
import './styles.css';
import AlertHistory from './AlertHistory';

const number = (value: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
const duration = (value: number | null) =>
  value === null ? 'Chưa có mẫu' : `${number(value / 1000)} giây`;
function money(value: number | null) {
  if (value === null) return 'Chưa đủ dữ liệu';
  if (value > 0 && value < 0.000001) return '< 0.000001 USD';
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 }).format(value)} USD`;
}
const share = (value: number | null) =>
  value === null ? 'Chưa có mẫu' : `${number(value * 100)}%`;
function costDetail(cost: DashboardResult['metrics']['cost']) {
  if (cost.capUsd === null)
    return `Chưa cấu hình mốc so sánh · ${cost.unpricedCalls} lần thiếu usage/đơn giá`;
  const ratio =
    cost.shareOfCap === null ? 'Chưa tính được tỷ lệ' : share(cost.shareOfCap);
  const partial = cost.unpricedCalls
    ? ` · Chưa gồm ${cost.unpricedCalls} lần thiếu usage/đơn giá`
    : '';
  return `Mốc ${money(cost.capUsd)} · ${ratio}${cost.capExceeded ? ' · Vượt mốc' : ''}${partial}`;
}
const time = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(value));

function Metrics({ data }: Readonly<{ data: DashboardResult }>) {
  const m = data.metrics;
  const cards = [
    {
      title: 'Lịch đã lưu',
      value: `${number(m.plans.perHour)} lịch/giờ`,
      detail: `${m.plans.count} lịch trong ${data.window.hours} giờ`,
    },
    {
      title: 'Thời gian đến Save',
      value: `p50 ${duration(m.latencyMs.p50)}`,
      detail: `p90 ${duration(m.latencyMs.p90)} · ${m.latencyMs.samples} mẫu, gồm thời gian thao tác`,
    },
    {
      title: 'Tool đúng schema',
      value: share(m.tools.schemaValidShare),
      detail: `${m.tools.schemaValid}/${m.tools.total} lượt gọi`,
    },
    {
      title: 'Vòng sửa lịch',
      value: number(m.repairs.rounds),
      detail: 'Số vòng sửa thực sự đã chạy',
    },
    {
      title: 'Validator chặn',
      value: number(m.validator.violations),
      detail: `${m.validator.blockedRuns}/${m.validator.runs} lần kiểm tra không đạt`,
    },
    {
      title: 'Run chạm giới hạn',
      value: number(m.limits.runs),
      detail: `${m.limits.timeoutRuns} timeout · ${m.limits.toolRuns} hết lượt tool · ${m.limits.repairRuns} hết vòng sửa (riêng)`,
    },
    {
      title: 'Lỗi model',
      value: number(m.model.errors),
      detail: `${m.model.timeouts} timeout · ${m.model.calls} lần gọi · ${m.model.providerRequests} lần thử provider`,
    },
    {
      title: 'Chi phí model ước tính',
      value: money(m.cost.estimatedUsd),
      detail: costDetail(m.cost),
    },
  ];
  return (
    <section className="obs-metrics" aria-label="Tám nhóm số đo">
      {cards.map((card) => (
        <article className="obs-card" key={card.title}>
          <h2>{card.title}</h2>
          <strong>{card.value}</strong>
          <p>{card.detail}</p>
        </article>
      ))}
    </section>
  );
}

function metricText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return `${value}`;
  throw new Error('Dữ liệu trace chưa đúng định dạng.');
}

function EventDetails({ entry }: Readonly<{ entry: TraceEvent }>) {
  const m = entry.metrics;
  switch (entry.event) {
    case 'model_call':
      return (
        <>
          <strong>Model · {metricText(m.model)}</strong>
          <p>
            Input {metricText(m.inputTokens ?? '?')} / output{' '}
            {metricText(m.outputTokens ?? '?')} / thinking{' '}
            {metricText(m.thinkingTokens ?? '?')} token ·{' '}
            {money(entry.costEstimateUsd)}
          </p>
          <small>
            {m.ok ? 'Thành công' : `Lỗi: ${metricText(m.error)}`} ·{' '}
            {metricText(m.providerRequests)} lần thử provider
          </small>
        </>
      );
    case 'tool_call':
      return (
        <>
          <strong>Tool · {metricText(m.tool)}</strong>
          <p>
            {m.schemaValid ? 'Đúng schema' : 'Sai schema'} ·{' '}
            {m.ok ? 'Thành công' : 'Lỗi hoặc bị từ chối'} ·{' '}
            {metricText(m.source)}
          </p>
        </>
      );
    case 'validator_run':
      return (
        <>
          <strong>
            Kiểm tra lịch ·{' '}
            {m.phase === 'save' ? 'Save — backend' : metricText(m.phase)}
          </strong>
          <p>
            {m.valid ? 'Đạt' : `${metricText(m.violations)} vi phạm bị chặn`}
          </p>
          {Array.isArray(m.rules) && m.rules.length > 0 && (
            <small>Rule: {m.rules.join(', ')}</small>
          )}
        </>
      );
    case 'repair_round':
      return <strong>Sửa lịch · vòng {metricText(m.round)}</strong>;
    case 'run_limited':
      return (
        <>
          <strong>Dừng vì giới hạn · {metricText(m.reason)}</strong>
          <p>
            {metricText(m.toolCalls)} lượt tool · {metricText(m.repairRounds)}{' '}
            vòng sửa · {duration(Number(m.elapsedMs))} hoạt động
          </p>
        </>
      );
    case 'schedule_edited':
      return (
        <strong>
          Chỉnh lịch · {metricText(m.source)} · revision{' '}
          {metricText(m.revision)}
        </strong>
      );
    case 'plan_saved':
      return (
        <>
          <strong>Lưu lịch · revision {metricText(m.revision)}</strong>
          <p>{duration(Number(m.elapsedMs))} từ mở form đến Save</p>
        </>
      );
    case 'problem_reported':
      return (
        <>
          <strong>
            Báo lỗi điểm dừng · {reportKindLabels[m.kind as StopReport['kind']]}
          </strong>
          <p>Địa điểm {metricText(m.placeId)}</p>
        </>
      );
    default:
      return <strong>Mở form · {m.mode === 'ai' ? 'AI' : 'Thủ công'}</strong>;
  }
}

function StepLegend({ data }: Readonly<{ data: TraceResult }>) {
  const counts = countSteps(data.events);
  return (
    <div className="obs-legend">
      <ul aria-label="Số bước theo loại">
        {(Object.keys(stepLabels) as (keyof typeof stepLabels)[]).map(
          (kind) => (
            <li key={kind} data-kind={kind}>
              {stepLabels[kind]} <strong>{counts[kind]}</strong>
            </li>
          ),
        )}
      </ul>
      <p className="obs-note">
        Thanh thời lượng so với bước lâu nhất
        {data.nextAfter ? ' trong các sự kiện đã tải' : ''}.
      </p>
    </div>
  );
}

function StepDuration({
  entry,
  longest,
}: Readonly<{ entry: TraceEvent; longest: number }>) {
  const value = stepDuration(entry);
  const width = durationShare(entry, longest);
  if (value === null || width === null) return null;
  return (
    <div className="obs-duration">
      <span className="obs-bar" aria-hidden="true">
        <span style={{ width: `${width * 100}%` }} />
      </span>
      <span>{number(value)} ms</span>
    </div>
  );
}

function Trace({ token, runId }: Readonly<{ token: string; runId: string }>) {
  const [data, setData] = useState<TraceResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    createObservabilityClient(token)
      .trace(runId, undefined, request.signal)
      .then(
        (value) => {
          if (!request.signal.aborted) {
            setData(value);
            setLoading(false);
          }
        },
        (cause) => {
          if (!request.signal.aborted) {
            setError(
              cause instanceof Error ? cause.message : 'Chưa tải được trace.',
            );
            setLoading(false);
          }
        },
      );
    return () => request.abort();
  }, [token, runId]);
  async function more() {
    if (!data?.nextAfter || loading) return;
    setLoading(true);
    setError('');
    try {
      const next = await createObservabilityClient(token).trace(
        runId,
        data.nextAfter,
        controller.current?.signal,
      );
      if (!controller.current?.signal.aborted)
        setData((current) =>
          current
            ? { ...next, events: [...current.events, ...next.events] }
            : next,
        );
    } catch (cause) {
      if (!controller.current?.signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Chưa tải được trang tiếp theo.',
        );
    } finally {
      if (!controller.current?.signal.aborted) setLoading(false);
    }
  }
  const longest = longestStep(data?.events ?? []);
  return (
    <section className="obs-trace" aria-label="Trace từng bước">
      <h2>Trace từng bước</h2>
      <code className="obs-run-id">{runId}</code>
      {data && (
        <p>
          {data.run.mode === 'ai' ? 'AI' : 'Thủ công'} · Mở lúc{' '}
          {time(data.run.openedAt)}
        </p>
      )}
      {loading && <output>Đang tải trace…</output>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && data.events.length > 0 && <StepLegend data={data} />}
      {data && (
        <ol className="obs-event-list">
          {data.events.map((entry) => (
            <li
              key={entry.id}
              data-event={entry.event}
              data-kind={stepKind(entry.event)}
              className={entry.level === 'warn' ? 'obs-warning' : ''}
            >
              <div className="obs-event-content">
                <EventDetails entry={entry} />
              </div>
              <StepDuration entry={entry} longest={longest} />
              <time dateTime={entry.time}>{time(entry.time)}</time>
            </li>
          ))}
        </ol>
      )}
      {data && !data.events.length && <p>Run này chưa có sự kiện.</p>}
      {data?.nextAfter && (
        <button type="button" disabled={loading} onClick={more}>
          Tải thêm sự kiện
        </button>
      )}
    </section>
  );
}

function ObservabilityWorkspace({ token }: Readonly<{ token: string | null }>) {
  const [hours, setHours] = useState<1 | 6 | 24>(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<DashboardResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(!token);
  const [runId, setRunId] = useState(
    () => new URLSearchParams(location.search).get('run') ?? '',
  );
  const [input, setInput] = useState(runId);
  const [opened, setOpened] = useState(0);
  const traceForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    setNotFound(false);
    createObservabilityClient(token)
      .dashboard(hours, controller.signal)
      .then(
        (value) => {
          if (!controller.signal.aborted) {
            setData(value);
            setLoading(false);
          }
        },
        (cause) => {
          if (!controller.signal.aborted) {
            setNotFound(
              cause instanceof ObservabilityError && cause.status === 404,
            );
            setError(
              cause instanceof Error ? cause.message : 'Chưa tải được dữ liệu.',
            );
            setLoading(false);
          }
        },
      );
    return () => controller.abort();
  }, [token, hours, refresh]);
  function chooseRun(id: string) {
    setRunId(id);
    setInput(id);
    setOpened((value) => value + 1);
    const url = new URL(location.href);
    url.searchParams.set('view', 'observability');
    url.searchParams.set('run', id);
    history.replaceState(null, '', url);
  }
  function chooseListedRun(id: string) {
    chooseRun(id);
    traceForm.current?.scrollIntoView();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    chooseRun(input.trim());
  }
  if (notFound || !token)
    return (
      <main className="observability-page">
        <h1>Không tìm thấy trang này.</h1>
      </main>
    );
  return (
    <main className="observability-page">
      <header className="page-header">
        <p className="eyebrow">Chỉ đọc · Admin</p>
        <h1>Theo dõi hoạt động</h1>
        <p>
          Số đo thực tế của các lần lập lịch, không chứa nội dung yêu cầu hay
          thông tin tài khoản.
        </p>
      </header>
      <div className="obs-toolbar">
        <label>
          Khoảng thời gian{' '}
          <select
            value={hours}
            onChange={(event) =>
              setHours(Number(event.target.value) as 1 | 6 | 24)
            }
          >
            <option value={1}>1 giờ</option>
            <option value={6}>6 giờ</option>
            <option value={24}>24 giờ</option>
          </select>
        </label>
        <button
          type="button"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          Làm mới
        </button>
      </div>
      {loading && <output>Đang tải số đo…</output>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && (
        <>
          <p className="obs-note">
            {time(data.window.start)} — {time(data.window.end)} · Giờ Việt Nam
          </p>
          <Metrics data={data} />
          <p className="obs-note">
            Chi phí là ước tính theo usage và đơn giá đã cấu hình; mốc so sánh
            chỉ dùng theo dõi, không chặn chi tiêu. Dấu ? hoặc “chưa đủ dữ liệu”
            là thông tin còn thiếu.
          </p>
        </>
      )}
      <form ref={traceForm} className="obs-trace-form" onSubmit={submit}>
        <label>
          Mã run cần xem{' '}
          <input
            value={input}
            onChange={(event) => setInput(event.target.value.trim())}
            required
            pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
            placeholder="Dán mã lần lập lịch"
          />
        </label>
        <button type="submit">Mở trace</button>
      </form>
      {runId && (
        <Trace
          key={`${token}:${runId}:${opened}`}
          token={token}
          runId={runId}
        />
      )}
      {data && (
        <>
          <section className="obs-runs">
            <h2>20 run gần nhất</h2>
            {data.runs.length ? (
              <ul>
                {data.runs.map((run) => (
                  <li key={run.runId}>
                    <button
                      type="button"
                      className="button-text"
                      aria-current={run.runId === runId ? 'true' : undefined}
                      onClick={() => chooseListedRun(run.runId)}
                    >
                      <code>{run.runId}</code>
                    </button>
                    <span>
                      {run.mode === 'ai' ? 'AI' : 'Thủ công'} ·{' '}
                      {time(run.openedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Chưa có lần lập lịch nào.</p>
            )}
          </section>
          <AlertHistory token={token} refresh={refresh} />
        </>
      )}
    </main>
  );
}

export default function ObservabilityPage({
  token,
}: Readonly<{ token: string | null }>) {
  return <ObservabilityWorkspace key={token ?? 'anonymous'} token={token} />;
}

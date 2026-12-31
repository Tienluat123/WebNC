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
  longestStep,
  stepFailed,
  stepKind,
  stepLabels,
  type StepKind,
} from '../../utils/traceSteps';
import { runCode } from '../../utils/labels';
import TraceSteps, {
  duration,
  format,
  money,
  number,
  time,
} from './TraceSteps';
import './styles.css';
import AlertHistory from './AlertHistory';
import Meter from './Meter';

const share = (value: number | null) =>
  value === null ? 'Chưa có mẫu' : `${number(value * 100)}%`;
const dayTime = format({
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
const modeLabel = (mode: 'ai' | 'manual') =>
  mode === 'ai' ? 'AI' : 'Thủ công';

type Card = {
  title: string;
  value: string;
  kind: StepKind | 'plan' | 'limit';
  tags: (string | false)[];
  alert?: boolean;
  meter?: number | null;
};

function metricCards(data: DashboardResult): Card[] {
  const m = data.metrics;
  return [
    {
      title: 'Lịch đã lưu mỗi giờ',
      value: number(m.plans.perHour),
      kind: 'plan',
      tags: [`Tổng ${m.plans.count} lịch`],
    },
    {
      title: 'Thời gian đến Save (p50)',
      value: duration(m.latencyMs.p50),
      kind: 'plan',
      tags: [
        m.latencyMs.p90 !== null && `p90 ${duration(m.latencyMs.p90)}`,
        `${m.latencyMs.samples} mẫu`,
      ],
    },
    {
      title: 'Tool đúng schema',
      value: share(m.tools.schemaValidShare),
      kind: 'tool',
      meter: m.tools.schemaValidShare,
      tags: [`${m.tools.schemaValid}/${m.tools.total} lượt`],
    },
    {
      title: 'Vòng sửa lịch',
      value: number(m.repairs.rounds),
      kind: 'repair',
      tags: [],
    },
    {
      title: 'Vi phạm bị chặn',
      value: number(m.validator.violations),
      kind: 'validator',
      tags: [`${m.validator.blockedRuns}/${m.validator.runs} lần kiểm tra`],
    },
    {
      title: 'Run chạm giới hạn',
      value: number(m.limits.runs),
      kind: 'limit',
      alert: m.limits.runs > 0,
      tags: [
        m.limits.timeoutRuns > 0 && `${m.limits.timeoutRuns} hết giờ`,
        m.limits.toolRuns > 0 && `${m.limits.toolRuns} hết lượt tool`,
        m.limits.repairRuns > 0 && `${m.limits.repairRuns} hết vòng sửa`,
      ],
    },
    {
      title: 'Lỗi model',
      value: number(m.model.errors),
      kind: 'model',
      alert: m.model.errors > 0,
      tags: [
        m.model.timeouts > 0 && `${m.model.timeouts} hết giờ`,
        `${m.model.calls} lượt gọi`,
        m.model.providerRequests !== m.model.calls &&
          `${m.model.providerRequests} lần thử`,
      ],
    },
    {
      title: 'Chi phí model ước tính',
      value: money(m.cost.estimatedUsd),
      kind: 'model',
      alert: m.cost.capExceeded === true,
      meter: m.cost.shareOfCap,
      tags: [
        m.cost.capUsd === null
          ? 'Chưa đặt mốc'
          : m.cost.capExceeded
            ? `Vượt mốc ${money(m.cost.capUsd)}`
            : `Mốc ${money(m.cost.capUsd)}`,
        m.cost.unpricedCalls > 0 && `Thiếu giá ${m.cost.unpricedCalls} lượt`,
      ],
    },
  ];
}

function Metrics({ data }: Readonly<{ data: DashboardResult | null }>) {
  if (!data)
    return (
      <div className="obs-metrics" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <div className="obs-card" key={index} />
        ))}
      </div>
    );
  return (
    <section className="obs-metrics" aria-label="Tám nhóm số đo">
      {metricCards(data).map((card) => (
        <article
          className={`obs-card${card.alert ? ' obs-card-alert' : ''}`}
          data-kind={card.kind}
          key={card.title}
        >
          <h2>{card.title}</h2>
          <strong>{card.value}</strong>
          {typeof card.meter === 'number' && <Meter share={card.meter} />}
          <p className="obs-tags">
            {card.tags.map((tag) => tag && <span key={tag}>{tag}</span>)}
          </p>
        </article>
      ))}
    </section>
  );
}

type Filter = keyof typeof stepLabels | 'all' | 'failed';

function StepFilter({
  events,
  filter,
  onChange,
}: Readonly<{
  events: TraceEvent[];
  filter: Filter;
  onChange: (filter: Filter) => void;
}>) {
  const options: [Filter, string, number][] = [
    ['all', 'Tất cả', events.length],
    ...Object.entries(countSteps(events)).map(
      ([kind, count]): [Filter, string, number] => [
        kind as keyof typeof stepLabels,
        stepLabels[kind as keyof typeof stepLabels],
        count,
      ],
    ),
    ['failed', 'Có lỗi', events.filter(stepFailed).length],
  ];
  return (
    <fieldset className="obs-filter">
      <legend className="sr-only">Lọc bước</legend>
      {options.map(([value, label, count]) => (
        <button
          type="button"
          key={value}
          data-kind={value}
          aria-pressed={filter === value}
          disabled={count === 0 && filter !== value}
          onClick={() => onChange(value)}
        >
          {label} <strong>{count}</strong>
        </button>
      ))}
    </fieldset>
  );
}

function Trace({ token, runId }: Readonly<{ token: string; runId: string }>) {
  const [data, setData] = useState<TraceResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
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
  const events = data?.events ?? [];
  const longest = longestStep(events);
  const shown = events.filter((entry) => {
    if (filter === 'all') return true;
    if (filter === 'failed') return stepFailed(entry);
    return stepKind(entry.event) === filter;
  });
  return (
    <div className="obs-trace">
      {loading && !data && <output>Đang tải trace…</output>}
      {data && events.length > 0 && (
        <StepFilter events={events} filter={filter} onChange={setFilter} />
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && !events.length && (
        <p className="obs-empty">Run này chưa có sự kiện.</p>
      )}
      {events.length > 0 && (
        <div className="obs-scroll">
          <TraceSteps steps={shown} longest={longest} />
          {data?.nextAfter && (
            <button type="button" disabled={loading} onClick={more}>
              Tải thêm sự kiện
            </button>
          )}
        </div>
      )}
    </div>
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
    const top = traceForm.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > innerHeight / 2) traceForm.current?.scrollIntoView();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    chooseRun(input.trim());
  }
  if (notFound || !token)
    return (
      <main className="observability-page obs-root">
        <h1>Không tìm thấy trang này.</h1>
      </main>
    );
  return (
    <main className="observability-page obs-root">
      <header className="obs-header">
        <h1>Theo dõi hoạt động</h1>
        <div className="obs-toolbar">
          {loading && <output>Đang tải…</output>}
          <fieldset className="obs-hours">
            <legend className="sr-only">Khoảng thời gian</legend>
            {([1, 6, 24] as const).map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={hours === value}
                onClick={() => setHours(value)}
              >
                {value} giờ
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            disabled={loading}
            onClick={() => setRefresh((value) => value + 1)}
          >
            Làm mới
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!error && <Metrics data={data} />}
      <div className="obs-workspace">
        <section
          className="obs-panel obs-trace-panel"
          aria-label="Trace từng bước"
        >
          <form ref={traceForm} className="obs-trace-form" onSubmit={submit}>
            <h2>Trace từng bước</h2>
            <input
              aria-label="Mã run cần xem"
              value={input}
              onChange={(event) => setInput(event.target.value.trim())}
              required
              pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
              placeholder="Dán mã run"
            />
            <button type="submit" className="button-primary">
              Mở trace
            </button>
          </form>
          {runId ? (
            <Trace
              key={`${token}:${runId}:${opened}`}
              token={token}
              runId={runId}
            />
          ) : (
            <p className="obs-empty">Chọn một run hoặc dán mã run để xem.</p>
          )}
        </section>
        <section className="obs-panel obs-runs" aria-label="20 run gần nhất">
          <h2>20 run gần nhất</h2>
          {data && !data.runs.length && (
            <p className="obs-empty">Chưa có lần lập lịch nào.</p>
          )}
          {data && data.runs.length > 0 && (
            <ul className="obs-scroll">
              {data.runs.map((run) => (
                <li key={run.runId}>
                  <button
                    type="button"
                    title={run.runId}
                    aria-current={run.runId === runId ? 'true' : undefined}
                    onClick={() => chooseListedRun(run.runId)}
                  >
                    <code>{runCode(run.runId)}</code>
                    <span className={`obs-badge obs-mode-${run.mode}`}>
                      {modeLabel(run.mode)}
                    </span>
                    <time dateTime={run.openedAt}>{dayTime(run.openedAt)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {data && <AlertHistory token={token} refresh={refresh} />}
      {data && (
        <details className="obs-help">
          <summary>Cách đọc số liệu</summary>
          <ul>
            <li>
              Số đo tính từ {time(data.window.start)} đến{' '}
              {time(data.window.end)}, giờ Việt Nam.
            </li>
            <li>Thời gian đến Save gồm cả thời gian người dùng thao tác.</li>
            <li>
              Chi phí là ước tính theo số token và đơn giá đã cấu hình. Mốc chỉ
              để so sánh, không chặn chi tiêu.
            </li>
            <li>Dấu ? nghĩa là thiếu dữ liệu.</li>
            <li>Thanh thời lượng so với bước lâu nhất đã tải của run.</li>
            <li>
              SLO kiểm tra mỗi 15 phút, trên cửa sổ 1 giờ, cần ít nhất 5 mẫu.
            </li>
            <li>
              “Đã gửi email” nghĩa là máy chủ email đã nhận thư, chưa chắc người
              nhận đã đọc.
            </li>
            <li>Trang không chứa nội dung yêu cầu hay thông tin tài khoản.</li>
          </ul>
        </details>
      )}
    </main>
  );
}

export default function ObservabilityPage({
  token,
}: Readonly<{ token: string | null }>) {
  return <ObservabilityWorkspace key={token ?? 'anonymous'} token={token} />;
}

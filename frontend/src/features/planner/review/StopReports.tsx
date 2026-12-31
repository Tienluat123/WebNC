import { useEffect, useState, useMemo } from 'react';
import {
  reportClient,
  reportKindLabels as labels,
  type StopReport,
  type ReportList,
  type RunEvent,
} from '../../../api/reports';
import type { PlannerSession } from '../../../api/plans';
import { runCode } from '../../../utils/labels';
import { longestStep } from '../../../utils/traceSteps';
import TraceSteps from '../../observability/TraceSteps';
import './reports.css';

type Client = ReturnType<typeof reportClient>;
type Stop = Pick<StopReport, 'dayIndex' | 'stopIndex' | 'placeId'>;

export function ReportButton({
  client,
  stop,
  onSent,
}: Readonly<{ client: Client; stop: Stop; onSent: () => void }>) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>(
    'idle',
  );
  const [kind, setKind] = useState<StopReport['kind']>('closed');
  const [note, setNote] = useState('');
  async function submit() {
    setStatus('busy');
    try {
      await client.report({ ...stop, kind, note: note.trim() });
      setNote('');
      setStatus('sent');
      setOpen(false);
      onSent();
    } catch {
      setStatus('error');
    }
  }
  return (
    <>
      <button
        type="button"
        className="map-link"
        disabled={status === 'busy'}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setStatus('idle');
        }}
      >
        Báo lỗi
      </button>
      {status === 'sent' && (
        <small role="status">Đã gửi báo lỗi cho nhóm.</small>
      )}
      {open && (
        <form
          className="report-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label>
            Vấn đề tại điểm dừng
            <select
              disabled={status === 'busy'}
              value={kind}
              onChange={(e) => setKind(e.target.value as StopReport['kind'])}
            >
              {Object.entries(labels).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ghi chú cho nhóm (không bắt buộc)
            <textarea
              disabled={status === 'busy'}
              maxLength={500}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Không ghi thông tin cá nhân"
            />
          </label>
          {status === 'error' && (
            <p role="alert">
              Chưa xác nhận được báo lỗi. Kiểm tra danh sách trước khi gửi lại.
            </p>
          )}
          <div className="planner-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={status === 'busy'}
            >
              {status === 'busy' ? 'Đang gửi…' : 'Gửi báo lỗi'}
            </button>
            <button
              type="button"
              disabled={status === 'busy'}
              onClick={() => setOpen(false)}
            >
              Hủy
            </button>
          </div>
        </form>
      )}
    </>
  );
}

function RunTrace({
  client,
  runId,
}: Readonly<{ client: Client; runId: string }>) {
  const [events, setEvents] = useState<RunEvent[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    document.getElementById('trace-' + runId)?.focus();
    client.trace().then(
      (data) => {
        if (current) setEvents(data.events);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [client, runId]);
  return (
    <section
      className="obs-root report-trace"
      id={'trace-' + runId}
      tabIndex={-1}
    >
      <h4>Nhật ký lần lập lịch</h4>
      {failed && <p role="alert">Không tải được nhật ký.</p>}
      {!events && !failed && <p role="status">Đang tải nhật ký…</p>}
      {events && <TraceSteps steps={events} longest={longestStep(events)} />}
    </section>
  );
}

export function ReportListPanel({
  client,
  placeName,
  runId,
}: Readonly<{
  client: Client;
  placeName: (id: string) => string;
  runId: string;
}>) {
  const [data, setData] = useState<ReportList>();
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [trace, setTrace] = useState(location.hash === '#trace-' + runId);
  useEffect(() => {
    let current = true;
    client.list().then(
      (value) => {
        if (current) setData(value);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [client, refresh]);
  return (
    <section
      className="planner-panel report-list"
      aria-label="Báo lỗi của nhóm"
    >
      <div className="planner-actions">
        <h3>Báo lỗi của nhóm</h3>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setData(undefined);
            setRefresh((n) => n + 1);
          }}
        >
          Tải lại
        </button>
      </div>
      {failed && <p role="alert">Không tải được danh sách báo lỗi.</p>}
      {!data && !failed && <p role="status">Đang tải báo lỗi…</p>}
      {data?.reports.length === 0 && <p>Chưa có báo lỗi cho lịch này.</p>}
      {data?.reports.map((r) => (
        <article key={r.id}>
          <div className="report-title">
            <strong>{placeName(r.placeId)}</strong>
            <span className="report-kind">{labels[r.kind]}</span>
          </div>
          <div className="tags">
            <span>
              Ngày {r.dayIndex + 1}, điểm {r.stopIndex + 1}
            </span>
            <span>{new Date(r.createdAt).toLocaleString('vi-VN')}</span>
          </div>
          {r.note && <p>{r.note}</p>}
          {data.canTrace ? (
            <a href={'#trace-' + r.runId} onClick={() => setTrace(true)}>
              Xem nhật ký {runCode(r.runId)}
            </a>
          ) : (
            <small>Mã lần lập lịch: {runCode(r.runId)}</small>
          )}
        </article>
      ))}
      {data?.canTrace && trace && <RunTrace client={client} runId={runId} />}
    </section>
  );
}

export function useReportClient(session: PlannerSession | null, id?: string) {
  const [version, update] = useState(0);
  const client = useMemo(
    () => (session && id ? reportClient(session, id) : null),
    [session, id],
  );
  return { client, version, onSent: () => update((v) => v + 1) };
}

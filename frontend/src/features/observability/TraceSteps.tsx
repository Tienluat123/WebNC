import { reportKindLabels, type StopReport } from '../../api/reports';
import type { RunEvent } from '../../../../backend/src/observability/types';
import {
  durationShare,
  stepDuration,
  stepFailed,
  stepKind,
  stepLabels,
  stepTime,
} from '../../utils/traceSteps';
import { ruleLabels } from '../planner/ruleLabels';
import Meter from './Meter';
import './styles.css';

export type TraceStep = RunEvent & {
  id?: string;
  costEstimateUsd?: number | null;
};

export const number = (value: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
export const duration = (value: number | null) =>
  value === null ? 'Chưa có mẫu' : stepTime(value);
export function money(value: number | null) {
  if (value === null) return 'Chưa đủ dữ liệu';
  if (value > 0 && value < 0.000001) return '< 0.000001 USD';
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 }).format(value)} USD`;
}
export const format =
  (options: Intl.DateTimeFormatOptions) => (value: string) =>
    new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      ...options,
    }).format(new Date(value));
export const time = format({ dateStyle: 'short', timeStyle: 'medium' });
const clock = format({ timeStyle: 'medium' });

function metricText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? `${value}`
    : '?';
}

const phases: Record<string, string> = {
  agent: 'Lúc AI xếp lịch',
  review: 'Lúc xem lại',
  save: 'Lúc Save',
};
const rules: Record<string, string> = {
  ...ruleLabels,
  selection: 'Địa điểm đã chọn',
};
const limits: Record<string, string> = {
  timeout: 'Hết thời gian',
  'tool-limit': 'Hết lượt tool',
  'repair-limit': 'Hết vòng sửa',
};
const errors: Record<string, string> = {
  provider: 'Lỗi từ Gemini',
  timeout: 'Hết thời gian',
  invalid: 'Trả lời sai định dạng',
  unavailable: 'Không gọi được',
};
const named = (labels: Record<string, string>, value: unknown) =>
  labels[metricText(value)] ?? metricText(value);

type StepView = {
  label: string;
  title: string;
  flags?: string[];
  passed?: boolean;
  facts?: [string, string][];
};

/** What one step shows: a short row, with the rest behind a click. */
function stepView(entry: TraceStep): StepView {
  const m = entry.metrics;
  switch (entry.event) {
    case 'model_call':
      return {
        label: stepLabels.model,
        title: m.ok ? 'Gọi Gemini' : 'Gọi Gemini lỗi',
        flags: m.ok ? [] : [named(errors, m.error)],
        facts: [
          ['Model', metricText(m.model)],
          ['Token vào', metricText(m.inputTokens ?? '?')],
          ['Token ra', metricText(m.outputTokens ?? '?')],
          ['Token suy nghĩ', metricText(m.thinkingTokens ?? '?')],
          ...(entry.costEstimateUsd === undefined
            ? []
            : [
                ['Chi phí ước tính', money(entry.costEstimateUsd)] as [
                  string,
                  string,
                ],
              ]),
          ['Số lần thử', metricText(m.providerRequests)],
        ],
      };
    case 'tool_call':
      return {
        label: stepLabels.tool,
        title: metricText(m.tool),
        flags: [
          ...(m.schemaValid ? [] : ['Sai schema']),
          ...(m.ok ? [] : ['Lỗi hoặc bị từ chối']),
        ],
        facts: [
          ['Schema', m.schemaValid ? 'Đúng' : 'Sai'],
          ['Kết quả', m.ok ? 'Thành công' : 'Lỗi hoặc bị từ chối'],
          ['Bên gọi', metricText(m.source)],
        ],
      };
    case 'validator_run':
      return {
        label: stepLabels.validator,
        title: named(phases, m.phase),
        passed: m.valid === true,
        flags: m.valid
          ? []
          : [
              `${metricText(m.violations)} vi phạm`,
              ...(Array.isArray(m.rules)
                ? m.rules.map((rule) => named(rules, rule))
                : []),
            ],
      };
    case 'repair_round':
      return { label: stepLabels.repair, title: `Vòng ${metricText(m.round)}` };
    case 'run_limited':
      return {
        label: 'Giới hạn',
        title: 'Dừng lập lịch',
        flags: [named(limits, m.reason)],
        facts: [
          ['Lượt tool', metricText(m.toolCalls)],
          ['Vòng sửa', metricText(m.repairRounds)],
          ['Đã chạy', duration(Number(m.elapsedMs))],
        ],
      };
    case 'schedule_edited':
      return {
        label: 'Chỉnh lịch',
        title: `Bản ${metricText(m.revision)}`,
        facts: [['Người chỉnh', m.source === 'ai' ? 'AI' : 'Thủ công']],
      };
    case 'plan_saved':
      return {
        label: 'Đã lưu',
        title: `Bản ${metricText(m.revision)}`,
        passed: true,
        facts: [['Từ mở form đến Save', duration(Number(m.elapsedMs))]],
      };
    case 'problem_reported':
      return {
        label: 'Báo lỗi',
        title: reportKindLabels[m.kind as StopReport['kind']],
        facts: [['Địa điểm', metricText(m.placeId)]],
      };
    default:
      return { label: 'Mở form', title: m.mode === 'ai' ? 'AI' : 'Thủ công' };
  }
}

function Step({
  entry,
  longest,
}: Readonly<{ entry: TraceStep; longest: number }>) {
  const view = stepView(entry);
  const value = stepDuration(entry);
  const row = (
    <>
      <span className="obs-kind">{view.label}</span>
      <span className="obs-step-title">
        <strong>{view.title}</strong>
        {view.passed && <span className="obs-badge obs-good">Đạt</span>}
        {view.flags?.map((flag) => (
          <span className="obs-badge obs-bad" key={flag}>
            {flag}
          </span>
        ))}
      </span>
      {value !== null && (
        <span className="obs-duration">
          <Meter share={durationShare(entry, longest) ?? 0} />
          <span>{stepTime(value)}</span>
        </span>
      )}
      <time dateTime={entry.time} title={time(entry.time)}>
        {clock(entry.time)}
      </time>
    </>
  );
  return (
    <li
      data-event={entry.event}
      data-kind={stepKind(entry.event)}
      className={stepFailed(entry) ? 'obs-failed' : ''}
    >
      {view.facts ? (
        <details>
          <summary className="obs-step">{row}</summary>
          <dl className="obs-facts">
            {view.facts.map(([label, fact]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{fact}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : (
        <div className="obs-step">{row}</div>
      )}
    </li>
  );
}

/** The steps of one run, on the admin page and in a plan's report log. */
export default function TraceSteps({
  steps,
  longest,
}: Readonly<{ steps: TraceStep[]; longest: number }>) {
  return (
    <ol className="obs-event-list">
      {steps.map((entry, index) => (
        <Step key={entry.id ?? index} entry={entry} longest={longest} />
      ))}
    </ol>
  );
}

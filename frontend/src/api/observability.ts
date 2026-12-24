import Ajv from 'ajv';
import { sloHistorySchema } from '../../../backend/src/observability/slo-schemas.js';
import type { SloHistory } from '../../../backend/src/observability/slo-types';
export type { SloHistory };
import {
  dashboardSchema,
  traceSchema,
} from '../../../backend/src/observability/read-schemas.js';
import type {
  DashboardResult,
  TraceResult,
} from '../../../backend/src/observability/dashboard-types';
export type { DashboardResult, TraceResult };

const ajv = new Ajv({ allErrors: true, format: 'full' });
const validateDashboard = ajv.compile(dashboardSchema);
const validateHistory = ajv.compile(sloHistorySchema);
const validateTrace = ajv.compile(traceSchema);

export class ObservabilityError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
  }
}

export function createObservabilityClient(token: string) {
  async function read(path: string, signal?: AbortSignal): Promise<unknown> {
    const response = await fetch(`/admin/observability${path}`, {
      method: 'GET',
      cache: 'no-store',
      signal,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok)
      throw new ObservabilityError(
        response.status,
        response.status === 404
          ? 'Không tìm thấy trang này.'
          : 'Chưa tải được dữ liệu theo dõi. Hãy thử lại hoặc chọn khoảng thời gian ngắn hơn.',
      );
    try {
      return await response.json();
    } catch {
      throw new Error('Dữ liệu theo dõi chưa đúng định dạng.');
    }
  }
  return {
    async alerts(signal?: AbortSignal): Promise<SloHistory> {
      const value = await read('/alerts', signal);
      if (!validateHistory(value))
        throw new Error('Dữ liệu theo dõi chưa đúng định dạng.');
      return value as SloHistory;
    },
    async dashboard(
      hours: 1 | 6 | 24,
      signal?: AbortSignal,
    ): Promise<DashboardResult> {
      const value = await read(`?hours=${hours}`, signal);
      if (!validateDashboard(value))
        throw new Error('Dữ liệu theo dõi chưa đúng định dạng.');
      const result = value as DashboardResult;
      if (result.window.hours !== hours)
        throw new Error('Dữ liệu theo dõi chưa đúng định dạng.');
      return result;
    },
    async trace(
      runId: string,
      after?: string,
      signal?: AbortSignal,
    ): Promise<TraceResult> {
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(runId))
        throw new Error('Mã lần lập lịch phải là UUID.');
      const query = after ? `?after=${encodeURIComponent(after)}` : '';
      const value = await read(
        `/runs/${encodeURIComponent(runId)}${query}`,
        signal,
      );
      if (!validateTrace(value))
        throw new Error('Dữ liệu trace chưa đúng định dạng.');
      const trace = value as TraceResult;
      if (
        trace.run.runId.toLowerCase() !== runId.toLowerCase() ||
        trace.events.some((event) => event.runId !== trace.run.runId)
      )
        throw new Error('Dữ liệu trace chưa đúng định dạng.');
      return trace;
    },
  };
}

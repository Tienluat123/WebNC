import Ajv from 'ajv';
import { reportSchema } from '../../../backend/src/reports/schemas.js';
import type { StopReport } from '../../../backend/src/reports/types';
import type { RunEvent } from '../../../backend/src/observability/types';
import type { PlannerSession } from './plans';

export type { StopReport, RunEvent };
export type ReportInput = Omit<StopReport, 'id' | 'runId' | 'createdAt'>;
export type ReportList = { reports: StopReport[]; canTrace: boolean };
export const reportKindLabels: Record<StopReport['kind'], string> = {
  closed: 'Đóng cửa',
  wrong_price: 'Sai giá',
  too_far: 'Quá xa',
  poor_fit: 'Không phù hợp',
};
const ajv = new Ajv({ format: 'full' });
const object = (properties: object) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const validateReport = ajv.compile(reportSchema);
const validateList = ajv.compile(
  object({
    reports: { type: 'array', items: reportSchema },
    canTrace: { type: 'boolean' },
  }),
);
const validateTrace = ajv.compile(
  object({
    events: {
      type: 'array',
      items: object({
        runId: reportSchema.properties.runId,
        time: reportSchema.properties.createdAt,
        level: { enum: ['info', 'warn'] },
        service: { const: 'planner' },
        event: { type: 'string' },
        metrics: { type: 'object' },
      }),
    },
  }),
);

export function reportClient(session: PlannerSession, id: string) {
  const path =
    '/groups/' +
    encodeURIComponent(session.groupId) +
    '/plans/' +
    encodeURIComponent(id) +
    '/reports';
  async function request<T>(
    validate: Ajv.ValidateFunction,
    suffix = '',
    body?: ReportInput,
  ) {
    const response = await fetch(path + suffix, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + session.accessToken,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok)
      throw new Error('Report request failed: ' + response.status);
    const data: unknown = await response.json();
    if (!validate(data)) throw new Error('Unexpected report data');
    return data as T;
  }
  return {
    list: () => request<ReportList>(validateList),
    report: (input: ReportInput) =>
      request<StopReport>(validateReport, '', input),
    trace: () => request<{ events: RunEvent[] }>(validateTrace, '/trace'),
  };
}

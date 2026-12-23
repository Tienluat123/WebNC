import Ajv from 'ajv';
import {
  planSchema,
  placeLocationSchema,
  toolSchemas,
} from '../../../backend/src/contracts/schemas.js';
import type {
  Cost,
  Plan,
  ValidationResult,
} from '../../../backend/src/contracts/types';
import type { PlacePreview } from './places';
import { proposalSchema } from '../../../backend/src/contracts/proposal.js';
import type {
  CandidateProposal,
  ProposalRequest,
} from '../../../backend/src/plans/types';
export type {
  CandidateProposal,
  CandidateScore,
  ProposalRequest,
} from '../../../backend/src/plans/types';

export type { Plan, Cost, ValidationResult };

export interface PlannerSession {
  userId: string;
  groupId: string;
  accessToken: string;
  memberRefs: string[];
  budget?: GroupBudget;
}

export interface GroupBudget {
  selfMemberRef: string;
  totalBudgetVnd: number;
  members: { memberRef: string; capVnd: number }[];
}

export interface PrivateDraft {
  id: string;
  runId?: string;
  revision: number;
  status: 'candidates' | 'confirmed' | 'review';
  candidatePlaceIds: string[];
  selectedPlaceIds: string[];
  pinnedPlaceIds: string[];
  plan: Plan | null;
  cost: Cost | null;
  validation: ValidationResult | null;
  createdAt: string;
  savedAt: null;
  proposal?: CandidateProposal;
}

export interface SavedPlan {
  id: string;
  runId?: string;
  revision: number;
  status: 'saved';
  plan: Plan;
  cost: Cost;
  savedAt: string;
}

export type PlanView = PrivateDraft | SavedPlan;
export interface GenerationResult {
  draft: PrivateDraft;
  warning: string | null;
  preview: Plan | null;
}
export type ScheduleDays = Omit<Plan['days'][number], 'stops'>[];
export interface PlannerPlace extends PlacePreview {
  ticketPriceVnd: number;
  menu: { id: string; name: string; priceVnd: number }[];
}

const ajv = new Ajv({ allErrors: true, format: 'full' });
const text = { type: 'string', minLength: 1 };
const money = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const ids = { type: 'array', items: text, uniqueItems: true, maxItems: 12 };
const nullable = (schema: object | boolean) => ({
  anyOf: [schema, { type: 'null' }],
});
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const common = { id: text, revision: { ...money, minimum: 1 } };
const runIdSchema = { type: 'string', format: 'uuid' };
const validateRun = ajv.compile(object({ runId: runIdSchema }));
const validateView = ajv.compile({
  oneOf: [
    object(
      {
        ...common,
        runId: runIdSchema,
        status: { enum: ['candidates', 'confirmed', 'review'] },
        candidatePlaceIds: { ...ids, minItems: 8 },
        selectedPlaceIds: ids,
        pinnedPlaceIds: ids,
        plan: nullable(planSchema),
        cost: nullable(toolSchemas.compute_cost.result),
        validation: nullable(toolSchemas.validate_plan.result),
        createdAt: { ...text, format: 'date-time' },
        savedAt: { type: 'null' },
        proposal: proposalSchema,
      },
      [
        'id',
        'revision',
        'status',
        'candidatePlaceIds',
        'selectedPlaceIds',
        'pinnedPlaceIds',
        'plan',
        'cost',
        'validation',
        'createdAt',
        'savedAt',
      ],
    ),
    object(
      {
        ...common,
        runId: runIdSchema,
        status: { const: 'saved' },
        plan: planSchema,
        cost: toolSchemas.compute_cost.result,
        savedAt: { ...text, format: 'date-time' },
      },
      ['id', 'revision', 'status', 'plan', 'cost', 'savedAt'],
    ),
  ],
});
const validateGeneration = ajv.compile(
  object({
    draft: validateView.schema,
    warning: nullable({ ...text, maxLength: 500 }),
    preview: nullable(planSchema),
  }),
);
const validateProposed = ajv.compile(
  object({
    draft: nullable(validateView.schema),
    warning: nullable({ ...text, maxLength: 500 }),
  }),
);
const validatePlace = ajv.compile({
  type: 'object',
  required: [
    'id',
    'name',
    'type',
    'district',
    'priceLevel',
    'ticketPriceVnd',
    'menu',
  ],
  properties: {
    id: text,
    name: text,
    type: text,
    district: text,
    priceLevel: { type: 'integer', minimum: 1, maximum: 4 },
    ticketPriceVnd: money,
    location: placeLocationSchema,
    address: text,
    typicalDurationMinutes: { type: 'integer', minimum: 1, maximum: 1440 },
    menu: {
      type: 'array',
      minItems: 1,
      maxItems: 8,
      items: object({ id: text, name: text, priceVnd: money }),
    },
  },
});

export class PlanApiError extends Error {
  status: number;
  issues: { detail: string; rule?: string }[];
  /** The latest shared schedule, sent with a 409 for a stale shared edit. */
  current?: SavedPlan;
  constructor(
    status: number,
    detail: string,
    issues: { detail: string; rule?: string }[] = [],
    current?: SavedPlan,
  ) {
    super(detail);
    this.status = status;
    this.issues = issues;
    this.current = current;
  }
}

export function createPlannerClient(session: PlannerSession, runId?: string) {
  const base = `/groups/${encodeURIComponent(session.groupId)}/plans`;
  async function fetchJson(
    method: string,
    suffix: string,
    body?: object,
  ): Promise<unknown> {
    const response = await fetch(`${base}${suffix}`, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        ...(runId ? { 'X-Run-Id': runId } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let value: unknown;
    try {
      value = await response.json();
    } catch {
      throw new Error('Phản hồi của máy chủ chưa đúng định dạng.');
    }
    if (!response.ok) {
      const problem = value as {
        detail?: unknown;
        errors?: unknown;
        current?: unknown;
      };
      const current =
        validateView(problem?.current) &&
        (problem.current as PlanView).status === 'saved'
          ? (problem.current as SavedPlan)
          : undefined;
      const issues = Array.isArray(problem?.errors)
        ? problem.errors.filter(
            (entry) => entry && typeof entry.detail === 'string',
          )
        : [];
      throw new PlanApiError(
        response.status,
        typeof problem?.detail === 'string'
          ? problem.detail
          : 'Không xử lý được yêu cầu.',
        issues,
        current,
      );
    }
    return value;
  }
  async function request(
    method: string,
    suffix: string,
    body?: object,
    expected?: PlanView['status'],
  ): Promise<PlanView> {
    const value = await fetchJson(method, suffix, body);
    if (!validateView(value))
      throw new Error('Dữ liệu lịch trả về chưa đúng định dạng.');
    const view = value as PlanView;
    if (expected && view.status !== expected)
      throw new Error('Trạng thái lịch trả về không khớp thao tác.');
    return view;
  }
  return {
    openRun: async (mode: 'ai' | 'manual'): Promise<string> => {
      const value = await fetchJson('POST', '/runs', { mode });
      if (!validateRun(value))
        throw new Error('Mã lần lập lịch trả về chưa đúng định dạng.');
      return (value as { runId: string }).runId;
    },
    propose: async (
      body: ProposalRequest,
    ): Promise<{ draft: PrivateDraft | null; warning: string | null }> => {
      const value = await fetchJson('POST', '/propose', body);
      if (!validateProposed(value))
        throw new Error('Đề xuất AI chưa đúng định dạng.');
      const result = value as {
        draft: PrivateDraft | null;
        warning: string | null;
      };
      if (
        result.draft &&
        (result.draft.status !== 'candidates' || !result.draft.proposal)
      )
        throw new Error('Đề xuất chưa sẵn sàng để xác nhận.');
      return result;
    },
    create: (candidatePlaceIds: string[]) =>
      request('POST', '', { candidatePlaceIds }, 'candidates'),
    get: (id: string) => request('GET', `/${encodeURIComponent(id)}`),
    updateCandidates: (
      id: string,
      revision: number,
      selectedPlaceIds: string[],
      pinnedPlaceIds: string[],
    ) =>
      request(
        'PATCH',
        `/${encodeURIComponent(id)}/candidates`,
        { revision, selectedPlaceIds, pinnedPlaceIds },
        'candidates',
      ),
    confirm: (id: string, revision: number) =>
      request(
        'POST',
        `/${encodeURIComponent(id)}/confirm`,
        { revision },
        'confirmed',
      ),
    // Back to candidate review; the server drops the schedule and cost.
    reopen: (id: string, revision: number) =>
      request(
        'POST',
        `/${encodeURIComponent(id)}/reopen`,
        { revision },
        'candidates',
      ),
    review: (id: string, revision: number, plan: Plan) =>
      request(
        'PUT',
        `/${encodeURIComponent(id)}/schedule`,
        { revision, plan },
        'review',
      ),
    generate: async (
      id: string,
      revision: number,
      days: ScheduleDays,
    ): Promise<GenerationResult> => {
      const value = await fetchJson(
        'POST',
        `/${encodeURIComponent(id)}/generate`,
        { revision, days },
      );
      if (
        !validateGeneration(value) ||
        (value as GenerationResult).draft.status === ('saved' as string)
      )
        throw new Error('Kết quả tạo lịch chưa đúng định dạng.');
      return value as GenerationResult;
    },
    // Any group member edits the shared schedule; a stale revision is a 409
    // whose error carries the latest version (`PlanApiError.current`).
    updateShared: async (
      id: string,
      revision: number,
      plan: Plan,
    ): Promise<SavedPlan> =>
      (await request(
        'PUT',
        `/${encodeURIComponent(id)}/shared`,
        { revision, plan },
        'saved',
      )) as SavedPlan,
    save: (id: string, revision: number) =>
      request('POST', `/${encodeURIComponent(id)}/save`, { revision }, 'saved'),
  };
}

export async function getPlannerPlace(
  id: string,
  signal: AbortSignal,
): Promise<PlannerPlace> {
  const response = await fetch(`/places/${encodeURIComponent(id)}`, {
    signal,
    cache: 'no-store',
  });
  if (!response.ok)
    throw new Error('Không tải được thông tin địa điểm và thực đơn.');
  const value: unknown = await response.json();
  if (!validatePlace(value) || (value as PlannerPlace).id !== id)
    throw new Error('Thông tin địa điểm chưa đúng định dạng.');
  return value as PlannerPlace;
}

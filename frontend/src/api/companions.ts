import Ajv from 'ajv';
import {
  companionListSchema,
  companionScoresSchema,
  preferenceSchema,
  uuidPattern,
} from '../../../backend/src/companions/schemas.js';
import type {
  CompanionList,
  CompanionScores,
  CompanionPreference,
  ReportReason,
} from '../../../backend/src/companions/types';
export type {
  CompanionList,
  CompanionScores,
  CompanionPreference,
  CompanionCandidate,
  Interest,
  ReportReason,
} from '../../../backend/src/companions/types';
const ajv = new Ajv({ allErrors: true, format: 'full' });
const validList = ajv.compile(companionListSchema),
  validScores = ajv.compile(companionScoresSchema),
  validPreference = ajv.compile(preferenceSchema);

export class CompanionError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const messages: Record<number, string> = {
  400: 'Lựa chọn chưa hợp lệ. Chỉ dùng các sở thích có trong danh sách.',
  401: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  404: 'Người này không còn xuất hiện trong danh sách tìm bạn.',
  409: 'Cần bật tìm bạn đồng hành trước khi tiếp tục.',
  429: 'Một yêu cầu chấm điểm đang chạy. Hãy đợi yêu cầu đó hoàn tất.',
  503: 'Tạm thời chưa tải hoặc chấm điểm được. Lựa chọn đã lưu vẫn được giữ; hãy thử lại sau.',
};

export function createCompanionsClient(token: string) {
  async function request(
    path: string,
    method: string,
    body?: unknown,
    signal?: AbortSignal,
  ) {
    const response = await fetch(`/companions${path}`, {
      method,
      signal,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok)
      throw new CompanionError(
        response.status,
        messages[response.status] ??
          'Chưa hoàn tất yêu cầu. Làm mới để kiểm tra trạng thái đã lưu.',
      );
    if (response.status === 204) return null;
    try {
      return (await response.json()) as unknown;
    } catch {
      throw new Error('Dữ liệu bạn đồng hành chưa đúng định dạng.');
    }
  }
  function idPath(id: string) {
    if (!uuidPattern.test(id)) throw new Error('Mã bạn đồng hành chưa hợp lệ.');
    return `/${encodeURIComponent(id)}`;
  }
  return {
    async list(signal?: AbortSignal): Promise<CompanionList> {
      const value = await request('', 'GET', undefined, signal);
      if (!validList(value))
        throw new Error('Dữ liệu bạn đồng hành chưa đúng định dạng.');
      return value as CompanionList;
    },
    async save(
      preference: CompanionPreference,
      signal?: AbortSignal,
    ): Promise<CompanionPreference> {
      const value = await request('/self', 'PATCH', preference, signal);
      if (!validPreference(value))
        throw new Error('Dữ liệu bạn đồng hành chưa đúng định dạng.');
      return value as CompanionPreference;
    },
    async scores(signal?: AbortSignal): Promise<CompanionScores> {
      const value = await request('/scores', 'POST', {}, signal);
      if (!validScores(value))
        throw new Error('Dữ liệu bạn đồng hành chưa đúng định dạng.');
      return value as CompanionScores;
    },
    async block(id: string, signal?: AbortSignal) {
      await request(`${idPath(id)}/block`, 'POST', {}, signal);
    },
    async report(id: string, reason: ReportReason, signal?: AbortSignal) {
      await request(`${idPath(id)}/report`, 'POST', { reason }, signal);
    },
  };
}

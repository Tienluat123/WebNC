import type { RunEvent } from '../observability/types';

export interface StopReport {
  id: string;
  runId: string;
  placeId: string;
  dayIndex: number;
  stopIndex: number;
  kind: 'closed' | 'wrong_price' | 'too_far' | 'poor_fit';
  note: string;
  createdAt: string;
}

export interface ReportStore {
  insert(
    record: StopReport & { planId: string; reporterId: string },
    event: RunEvent,
  ): Promise<void>;
  list(planId: string): Promise<StopReport[]>;
  trace(runId: string): Promise<RunEvent[]>;
}

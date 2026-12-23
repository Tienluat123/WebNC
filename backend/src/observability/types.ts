import type { SessionContext } from '../contracts/types';

export interface PlannerRun {
  id: string;
  creatorId: string;
  groupId: string;
  mode: 'ai' | 'manual';
  createdAt: string;
}

export interface RunEvent {
  level: 'info' | 'warn';
  time: string;
  service: 'planner';
  runId: string;
  event: string;
  metrics: Record<string, unknown>;
}

export interface RunEventsStore {
  create(record: PlannerRun): Promise<void>;
  get(id: string): Promise<PlannerRun | null>;
  append(event: RunEvent): Promise<void>;
}

export type Observe = (event: string, metrics: Record<string, unknown>) => void;
export interface RunScope {
  id: string;
  emit: Observe;
  flush(): Promise<void>;
  elapsedMs(): number;
}

export interface RunEvents {
  open(session: SessionContext, mode: PlannerRun['mode']): Promise<string>;
  scope(id: string, session: SessionContext): Promise<RunScope>;
}

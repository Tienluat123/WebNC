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
  /** Only the run's creator, unless `sharedPlan`: then any member of its group.
   * Pass it only after checking that the run's plan is saved and accessible. */
  scope(
    id: string,
    session: SessionContext,
    options?: { sharedPlan?: boolean },
  ): Promise<RunScope>;
}

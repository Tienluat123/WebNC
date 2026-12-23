import type { RunEvent } from './types';

export interface ModelPrice {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}
export interface CostOptions {
  pricing?: Record<string, ModelPrice>;
  capUsd?: number | null;
}
export interface DashboardMetrics {
  plans: { count: number; perHour: number };
  latencyMs: { p50: number | null; p90: number | null; samples: number };
  tools: {
    total: number;
    schemaValid: number;
    schemaValidShare: number | null;
  };
  repairs: { rounds: number };
  validator: { runs: number; blockedRuns: number; violations: number };
  limits: {
    runs: number;
    timeoutRuns: number;
    toolRuns: number;
    repairRuns: number;
  };
  model: {
    calls: number;
    providerRequests: number;
    errors: number;
    timeouts: number;
    durationMs: number;
  };
  cost: {
    estimatedUsd: number | null;
    unpricedCalls: number;
    capUsd: number | null;
    shareOfCap: number | null;
    capExceeded: boolean | null;
  };
}
export interface RunSummary {
  runId: string;
  mode: 'ai' | 'manual';
  openedAt: string;
}
export interface TraceEvent extends RunEvent {
  id: string;
  costEstimateUsd: number | null;
}
export interface DashboardResult {
  window: { start: string; end: string; hours: number };
  metrics: DashboardMetrics;
  runs: RunSummary[];
}
export interface TraceResult {
  run: RunSummary;
  events: TraceEvent[];
  nextAfter: string | null;
}
export interface ObservabilityReader {
  listEvents(options: {
    start: string;
    end: string;
    limit: number;
  }): Promise<unknown[]>;
  listRuns(options: { limit: number }): Promise<unknown[]>;
  getRun(id: string): Promise<unknown | null>;
  listRunEvents(
    id: string,
    options: { after?: string; limit: number },
  ): Promise<unknown[]>;
}

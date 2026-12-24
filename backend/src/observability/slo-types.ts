import type { RunEvent } from './types';

export interface SloCheck {
  sloId: 'model-requests-60s';
  windowStart: string;
  windowEnd: string;
  checkedAt: string;
  source: 'run-events' | 'intentional-test';
  deliveryConfigured: boolean;
  status: 'met' | 'missed' | 'insufficient';
  samples: number;
  good: number;
  goodShare: number | null;
  targetShare: number;
  maxDurationMs: number;
  minSamples: number;
}
export interface SloAlert {
  id: string;
  createdAt: string;
  intentional: boolean;
  check: SloCheck;
  status: 'pending' | 'sent' | 'failed';
  sentAt: string | null;
  failure?: 'notification-failed' | null;
}
export interface SloStore {
  saveCheck(record: SloCheck): Promise<void>;
  claim(record: SloAlert): Promise<boolean>;
  update(record: SloAlert): Promise<void>;
  lastCheck(): Promise<SloCheck | null>;
  listAlerts(): Promise<SloAlert[]>;
}
export interface SloReader {
  listEvents(options: {
    start: string;
    end: string;
    limit: number;
  }): Promise<RunEvent[]>;
}
export interface SloHistory {
  definition: {
    targetShare: number;
    maxDurationMs: number;
    minSamples: number;
    windowMs: number;
    intervalMs: number;
    cooldownMs: number;
  };
  lastCheck: SloCheck | null;
  alerts: SloAlert[];
}

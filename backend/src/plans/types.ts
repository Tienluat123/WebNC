import type { Cost, Plan, ValidationResult } from '../contracts/types';

export interface ProposalRequest {
  date: string;
  endDate?: string;
  startPlaceId: string;
  startMinute: number;
  endMinute: number;
  type?: string;
  district?: string;
  priceLevel?: number;
}
export interface CandidateScore {
  placeId: string;
  score: number;
  reason: string;
  timeOfDay: 'morning' | 'afternoon' | 'evening';
  memberScores: { memberRef: string; score: number; reason: string }[];
}
export interface CandidateProposal {
  request: ProposalRequest;
  candidates: CandidateScore[];
}

export interface DraftRecord {
  id: string;
  runId?: string;
  creatorId: string;
  groupId: string;
  revision: number;
  status: 'candidates' | 'confirmed' | 'review' | 'saved';
  candidatePlaceIds: string[];
  selectedPlaceIds: string[];
  pinnedPlaceIds: string[];
  plan: Plan | null;
  cost: Cost | null;
  validation: ValidationResult | null;
  createdAt: string;
  savedAt: string | null;
  savedFromRevision: number | null;
  proposal?: CandidateProposal;
  agentState?: {
    toolCalls: number;
    repairRounds: number;
    elapsedMs: number;
    contents: unknown[];
    toolLog: unknown[];
  };
}

// A database adapter must make compareAndSwap atomic across server instances.
// Transition to saved must also insert the unique final plan in that transaction.
export interface PlansStore {
  create(record: DraftRecord): Promise<DraftRecord>;
  get(id: string): Promise<DraftRecord | null>;
  listSaved(groupId: string): Promise<DraftRecord[]>;
  compareAndSwap(
    record: DraftRecord,
    expectedRevision: number,
  ): Promise<DraftRecord | null>;
  // Edit an already saved plan. Atomic on revision, and updates the shared
  // `plans` row in the same transaction. Returns null on a stale revision.
  updateSaved(
    record: DraftRecord,
    expectedRevision: number,
  ): Promise<DraftRecord | null>;
}

export interface CandidateUpdate {
  revision: number;
  selectedPlaceIds: string[];
  pinnedPlaceIds: string[];
}

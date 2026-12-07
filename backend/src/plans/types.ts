import type { Cost, Plan, ValidationResult } from '../contracts/types';

export interface DraftRecord {
  id: string;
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
}

// A database adapter must make compareAndSwap atomic across server instances.
// Transition to saved must also insert the unique final plan in that transaction.
export interface PlansStore {
  create(record: DraftRecord): Promise<DraftRecord>;
  get(id: string): Promise<DraftRecord | null>;
  compareAndSwap(
    record: DraftRecord,
    expectedRevision: number,
  ): Promise<DraftRecord | null>;
}

export interface CandidateUpdate {
  revision: number;
  selectedPlaceIds: string[];
  pinnedPlaceIds: string[];
}

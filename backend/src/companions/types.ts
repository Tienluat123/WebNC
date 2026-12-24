export type Interest =
  | 'coffee'
  | 'museum'
  | 'street-food'
  | 'parks'
  | 'art'
  | 'shopping'
  | 'history'
  | 'nightlife';
export interface CompanionPreference {
  enabled: boolean;
  interests: Interest[];
}
export interface CompanionCandidate {
  id: string;
  interests: Interest[];
}
export interface CompanionList {
  self: CompanionPreference;
  candidates: CompanionCandidate[];
  limit: 12;
}
export interface CompanionScores {
  basis: 'interests-only';
  scores: { id: string; score: number }[];
}
export type ReportReason = 'spam' | 'inappropriate' | 'other';
export interface CompanionsStore {
  getSelf(userId: string): Promise<CompanionPreference | null>;
  saveSelf(
    userId: string,
    preference: CompanionPreference,
  ): Promise<CompanionPreference>;
  listVisible(userId: string, limit: number): Promise<CompanionCandidate[]>;
  restrict(
    userId: string,
    publicId: string,
    kind: 'block' | 'report',
    reason?: ReportReason,
  ): Promise<boolean>;
}
export interface CompanionModel {
  generate(request: {
    system: string;
    contents: unknown[];
    tools: string[];
    signal: AbortSignal;
  }): Promise<unknown>;
}

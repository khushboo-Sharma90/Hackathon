export const MAX_INPUT_LENGTH = 4000;

export const TO_BE_CONFIRMED = 'To be confirmed';

export const FIELD_KEYS = [
  'deliverables',
  'style',
  'pages',
  'content',
  'timeline',
  'budget',
  'acceptance',
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

export const FIELD_LABELS: Record<FieldKey, string> = {
  deliverables: 'Deliverables and features',
  style: 'Design and style',
  pages: 'Pages / scope size',
  content: 'Content owner (text and images)',
  timeline: 'Deadline',
  budget: 'Budget',
  acceptance: 'Sign-off criteria',
};

export const STATUSES = ['confirmed', 'unclear', 'missing'] as const;

export type Status = (typeof STATUSES)[number];

/** Raw suggestion returned by the AI for a single point (before verification). */
export interface AiPoint {
  field: FieldKey;
  status: Status;
  value: string | null;
  quote: string | null;
  note: string;
}

/** Snapshot stored when a client choice is confirmed so Undo restores exact prior state. */
export interface PointSnapshot {
  status: Status;
  value: string | null;
  quote: string | null;
  span: [number, number] | null;
  note: string;
  verified: boolean;
  editedByUser: boolean;
}

/** Verified point shown in the UI after code checks quotes, locks, and spans. */
export interface Point extends AiPoint {
  verified: boolean;
  span: [number, number] | null;
  editedByUser: boolean;
  chosenByClient?: boolean;
  previousSnapshot?: PointSnapshot;
}

export interface SessionConflict {
  field: FieldKey;
  kind: 'date' | 'count';
  label: string;
  quotes: string[];
  message: string;
  resolved?: boolean;
}

export interface ReplyProposal {
  id: string;
  field: FieldKey;
  oldValue: string;
  newValue: string;
  quote: string | null;
  note: string;
  verified: boolean;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface BriefVersion {
  id: string;
  versionNumber: number;
  label: string;
  createdAt: string;
  reason: 'agreed' | 'scope_change';
  summary: string;
  projectTitle: string;
  points: Point[];
  scoreConfirmed: number;
  scoreTotal: number;
}

export interface AiReplyProposal {
  field: FieldKey;
  newValue: string;
  quote: string | null;
  note: string;
}

export interface AiReplyCheckResponse {
  proposals: AiReplyProposal[];
}

export const SCOPE_CHANGE_LABELS = [
  'new',
  'changed',
  'removed',
  'already_agreed',
  'question',
  'unclear',
] as const;

export type ScopeChangeLabel = (typeof SCOPE_CHANGE_LABELS)[number];

export interface AiScopeChangeItem {
  label: ScopeChangeLabel;
  field: FieldKey | null;
  summary: string;
  newValue: string | null;
  quote: string | null;
  note: string;
}

export interface AiScopeCheckResponse {
  changes: AiScopeChangeItem[];
}

export interface SuggestedQuestion {
  id: string;
  field: FieldKey;
  text: string;
}

export interface AiSuggestQuestionsResponse {
  questions: Array<{ field: FieldKey; text: string }>;
}

export interface ScopeChangeItem {
  id: string;
  label: ScopeChangeLabel;
  field: FieldKey | null;
  summary: string;
  oldValue: string;
  newValue: string | null;
  quote: string | null;
  note: string;
  verified: boolean;
  status: 'pending' | 'approved' | 'rejected';
  createdVersionLabel?: string;
}

export interface ReviewSession {
  originalText: string;
  maskedText: string;
  maskCounts: {
    email: number;
    phone: number;
    link: number;
    key: number;
  };
  analysis: Analysis;
  conflictMessages: string[];
  conflicts?: SessionConflict[];
  isFallback: boolean;
  fallbackReason?: string;
  versions?: BriefVersion[];
  agreedVersionId?: string | null;
  pendingReplyItems?: ReplyProposal[];
  scopeChanges?: ScopeChangeItem[];
  scopeCheckNoChanges?: boolean;
}

export interface Question {
  field: FieldKey;
  text: string;
  priority: number;
}

/** Raw JSON payload expected from POST /api/analyze. */
export interface AiAnalysis {
  projectTitle: string;
  points: AiPoint[];
  questions: Question[];
}

/** Full verified analysis stored and edited in the browser. */
export interface Analysis {
  projectTitle: string;
  points: Point[];
  questions: Question[];
}

export const API_ERROR_CODES = [
  'INVALID_INPUT',
  'AI_TIMEOUT',
  'AI_INVALID_OUTPUT',
  'AI_UNAVAILABLE',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}

export interface SampleMessage {
  id: string;
  label: string;
  text: string;
}

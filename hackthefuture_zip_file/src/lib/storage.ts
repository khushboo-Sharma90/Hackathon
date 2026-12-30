import { z } from 'zod';
import {
  FIELD_KEYS,
  SCOPE_CHANGE_LABELS,
  STATUSES,
  type ReviewSession,
} from '../shared/types.ts';

export const DRAFTS_STORAGE_KEY = 'unblur.drafts.v1';
export const DRAFTS_STORAGE_VERSION = 1;

export interface SavedDraft {
  id: string;
  updatedAt: string;
  session: ReviewSession;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface LoadDraftsResult {
  drafts: SavedDraft[];
  error: string | null;
}

export interface SaveDraftsResult {
  ok: boolean;
  error: string | null;
}

const spanSchema = z.tuple([z.number(), z.number()]).nullable();

const pointSnapshotSchema = z.object({
  status: z.enum(STATUSES),
  value: z.string().nullable(),
  quote: z.string().nullable(),
  span: spanSchema,
  note: z.string(),
  verified: z.boolean(),
  editedByUser: z.boolean(),
});

const pointSchema = z.object({
  field: z.enum(FIELD_KEYS),
  status: z.enum(STATUSES),
  value: z.string().nullable(),
  quote: z.string().nullable(),
  note: z.string(),
  verified: z.boolean(),
  span: spanSchema,
  editedByUser: z.boolean(),
  chosenByClient: z.boolean().optional(),
  previousSnapshot: pointSnapshotSchema.optional(),
});

const replyProposalSchema = z.object({
  id: z.string(),
  field: z.enum(FIELD_KEYS),
  oldValue: z.string(),
  newValue: z.string(),
  quote: z.string().nullable(),
  note: z.string(),
  verified: z.boolean(),
  status: z.enum(['pending', 'accepted', 'rejected']),
});

const scopeChangeItemSchema = z.object({
  id: z.string(),
  label: z.enum(SCOPE_CHANGE_LABELS),
  field: z.enum(FIELD_KEYS).nullable(),
  summary: z.string(),
  oldValue: z.string(),
  newValue: z.string().nullable(),
  quote: z.string().nullable(),
  note: z.string(),
  verified: z.boolean(),
  status: z.enum(['pending', 'approved', 'rejected']),
  createdVersionLabel: z.string().optional(),
});

const briefVersionSchema = z.object({
  id: z.string(),
  versionNumber: z.number(),
  label: z.string(),
  createdAt: z.string(),
  reason: z.enum(['agreed', 'scope_change']),
  summary: z.string(),
  projectTitle: z.string(),
  points: z.array(pointSchema),
  scoreConfirmed: z.number(),
  scoreTotal: z.number(),
});

const conflictSchema = z.object({
  field: z.enum(FIELD_KEYS),
  kind: z.enum(['date', 'count']),
  label: z.string(),
  quotes: z.array(z.string()),
  message: z.string(),
  resolved: z.boolean().optional(),
});

const questionSchema = z.object({
  field: z.enum(FIELD_KEYS),
  text: z.string(),
  priority: z.number(),
});

const savedDraftSchema = z.object({
  id: z.string().min(1),
  updatedAt: z.string().min(1),
  session: z.object({
    originalText: z.string(),
    maskedText: z.string(),
    maskCounts: z.object({
      email: z.number(),
      phone: z.number(),
      link: z.number(),
      key: z.number(),
    }),
    analysis: z.object({
      projectTitle: z.string(),
      points: z.array(pointSchema),
      questions: z.array(questionSchema),
    }),
    conflictMessages: z.array(z.string()),
    conflicts: z.array(conflictSchema).optional(),
    isFallback: z.boolean(),
    fallbackReason: z.string().optional(),
    versions: z.array(briefVersionSchema).optional(),
    agreedVersionId: z.string().nullable().optional(),
    pendingReplyItems: z.array(replyProposalSchema).optional(),
    scopeChanges: z.array(scopeChangeItemSchema).optional(),
    scopeCheckNoChanges: z.boolean().optional(),
  }),
});

const draftsEnvelopeSchema = z.object({
  version: z.literal(DRAFTS_STORAGE_VERSION),
  drafts: z.array(savedDraftSchema),
});

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Loads saved drafts from the single versioned localStorage key.
 * Gracefully handles unavailable, corrupt, or outdated storage without throwing.
 */
export function loadDrafts(storage: StorageLike | null = getDefaultStorage()): LoadDraftsResult {
  if (!storage) {
    return {
      drafts: [],
      error: 'Local browser storage is unavailable. Drafts cannot be saved in this session.',
    };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(DRAFTS_STORAGE_KEY);
  } catch {
    return {
      drafts: [],
      error: 'Could not read saved drafts from local storage.',
    };
  }

  if (raw === null) {
    return { drafts: [], error: null };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return {
      drafts: [],
      error: 'Saved draft data was corrupted and could not be loaded.',
    };
  }

  const validated = draftsEnvelopeSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      drafts: [],
      error: 'Saved draft format was unrecognized and could not be loaded.',
    };
  }

  const sorted = [...validated.data.drafts].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  return { drafts: sorted, error: null };
}

function writeDrafts(
  drafts: readonly SavedDraft[],
  storage: StorageLike | null,
): SaveDraftsResult {
  if (!storage) {
    return {
      ok: false,
      error: 'Local browser storage is unavailable. Changes could not be saved.',
    };
  }

  try {
    const payload = JSON.stringify({
      version: DRAFTS_STORAGE_VERSION,
      drafts,
    });
    storage.setItem(DRAFTS_STORAGE_KEY, payload);
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save drafts. Browser storage may be full or blocked.',
    };
  }
}

export function upsertDraft(
  existing: readonly SavedDraft[],
  draft: SavedDraft,
  storage: StorageLike | null = getDefaultStorage(),
): { drafts: SavedDraft[]; error: string | null } {
  const withoutCurrent = existing.filter((d) => d.id !== draft.id);
  const next = [draft, ...withoutCurrent].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const saved = writeDrafts(next, storage);
  return { drafts: next, error: saved.error };
}

export function deleteDraft(
  existing: readonly SavedDraft[],
  draftId: string,
  storage: StorageLike | null = getDefaultStorage(),
): { drafts: SavedDraft[]; error: string | null } {
  const next = existing.filter((d) => d.id !== draftId);
  const saved = writeDrafts(next, storage);
  return { drafts: next, error: saved.error };
}

export function deleteAllDrafts(
  storage: StorageLike | null = getDefaultStorage(),
): { drafts: SavedDraft[]; error: string | null } {
  if (!storage) {
    return {
      drafts: [],
      error: 'Local browser storage is unavailable. Saved drafts could not be cleared.',
    };
  }

  try {
    storage.removeItem(DRAFTS_STORAGE_KEY);
    return { drafts: [], error: null };
  } catch {
    return {
      drafts: [],
      error: 'Could not clear saved drafts from local storage.',
    };
  }
}

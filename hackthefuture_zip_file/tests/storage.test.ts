import { describe, expect, it } from 'vitest';
import {
  DRAFTS_STORAGE_KEY,
  deleteAllDrafts,
  deleteDraft,
  loadDrafts,
  upsertDraft,
  type SavedDraft,
  type StorageLike,
} from '../src/lib/storage.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeDraft(id: string, title: string, updatedAt: string): SavedDraft {
  return {
    id,
    updatedAt,
    session: {
      originalText: 'Need a modern website',
      maskedText: 'Need a modern website',
      maskCounts: { email: 0, phone: 0, link: 0, key: 0 },
      analysis: {
        projectTitle: title,
        points: [
          {
            field: 'style',
            status: 'unclear',
            value: null,
            quote: 'modern',
            note: 'Vague term',
            verified: true,
            span: [7, 13],
            editedByUser: false,
          },
        ],
        questions: [
          { field: 'timeline', text: 'When should it launch?', priority: 1 },
        ],
      },
      conflictMessages: [],
      isFallback: false,
    },
  };
}

describe('storage (saved drafts)', () => {
  it('returns empty list with no error when storage is empty', () => {
    const storage = createMemoryStorage();
    expect(loadDrafts(storage)).toEqual({ drafts: [], error: null });
  });

  it('saves, updates, loads, deletes one, and deletes all under one versioned key', () => {
    const storage = createMemoryStorage();
    const d1 = makeDraft('a', 'First site', '2026-12-29T10:00:00.000Z');
    const d2 = makeDraft('b', 'Second site', '2026-12-29T11:00:00.000Z');

    let res = upsertDraft([], d1, storage);
    expect(res.error).toBeNull();
    res = upsertDraft(res.drafts, d2, storage);
    expect(res.error).toBeNull();

    // Update d1 with newer timestamp so it moves to the top
    const d1Updated = makeDraft('a', 'First site updated', '2026-12-29T12:00:00.000Z');
    res = upsertDraft(res.drafts, d1Updated, storage);
    expect(res.drafts.map((d) => d.id)).toEqual(['a', 'b']);

    const loaded = loadDrafts(storage);
    expect(loaded.error).toBeNull();
    expect(loaded.drafts).toHaveLength(2);
    expect(loaded.drafts[0]?.session.analysis.projectTitle).toBe('First site updated');

    const afterDelete = deleteDraft(loaded.drafts, 'b', storage);
    expect(afterDelete.drafts.map((d) => d.id)).toEqual(['a']);

    const cleared = deleteAllDrafts(storage);
    expect(cleared.error).toBeNull();
    expect(storage.getItem(DRAFTS_STORAGE_KEY)).toBeNull();
  });

  it('handles corrupt JSON without crashing', () => {
    const storage = createMemoryStorage();
    storage.setItem(DRAFTS_STORAGE_KEY, '{not valid json');

    const loaded = loadDrafts(storage);
    expect(loaded.drafts).toEqual([]);
    expect(loaded.error).toContain('corrupted');
  });

  it('handles wrong schema/version without crashing', () => {
    const storage = createMemoryStorage();
    storage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify({ version: 99, drafts: [] }));

    const loaded = loadDrafts(storage);
    expect(loaded.drafts).toEqual([]);
    expect(loaded.error).toContain('unrecognized');
  });

  it('handles unavailable or throwing storage gracefully', () => {
    expect(loadDrafts(null).error).toContain('unavailable');

    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    expect(loadDrafts(throwing).error).toContain('Could not read');
    expect(upsertDraft([], makeDraft('x', 'Test', '2026-12-29T10:00:00.000Z'), throwing).error).toContain(
      'Could not save',
    );
    expect(deleteAllDrafts(throwing).error).toContain('Could not clear');
  });
});

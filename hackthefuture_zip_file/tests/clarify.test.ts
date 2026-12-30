import { describe, expect, it } from 'vitest';
import { formatQuestionsForCopy } from '../src/lib/brief.ts';
import {
  formatDateChoice,
  getClarifyOptionsForField,
  getClientChoiceForField,
} from '../src/lib/clarify.ts';
import { loadDrafts, upsertDraft, type StorageLike } from '../src/lib/storage.ts';
import type { Point, Question, SessionConflict } from '../src/shared/types.ts';

function makePoint(overrides: Partial<Point> & Pick<Point, 'field'>): Point {
  return {
    status: 'unclear',
    value: null,
    quote: null,
    note: '',
    verified: true,
    span: null,
    editedByUser: false,
    ...overrides,
  };
}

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

describe('getClarifyOptionsForField', () => {
  it('returns style preview options for client style quotes', () => {
    const words = [
      'clean',
      'modern',
      'attractive',
      'professional',
      'minimal',
      'stylish',
      'elegant',
    ];

    for (const word of words) {
      const points = [makePoint({ field: 'style', quote: `Make it ${word}` })];
      const spec = getClarifyOptionsForField('style', points);
      expect(spec?.kind).toBe('style');
      expect(spec?.options.map((o) => `${o.letter}. ${o.label}`)).toEqual([
        'A. Minimal',
        'B. Bold',
        'C. Corporate',
      ]);
    }
  });

  it('ignores AI notes/values when client quote does not contain trigger words', () => {
    const points = [
      makePoint({
        field: 'style',
        quote: 'matching brand guidelines',
        note: 'Client likely wants a modern clean look',
        value: 'modern',
      }),
      makePoint({
        field: 'timeline',
        quote: 'next quarter',
        note: 'Urgent launch ASAP',
      }),
    ];

    expect(getClarifyOptionsForField('style', points)).toBeNull();
    expect(getClarifyOptionsForField('timeline', points)).toBeNull();
  });

  it('returns date input spec for deadline trigger words', () => {
    for (const word of ['ASAP', 'soon', 'quickly', 'urgent']) {
      const points = [makePoint({ field: 'timeline', quote: `Need it ${word}` })];
      const spec = getClarifyOptionsForField('timeline', points);
      expect(spec?.kind).toBe('date');
      expect(spec?.options).toEqual([]);
    }
  });

  it('returns 4 options when quote contains "simple" on that field', () => {
    const points = [
      makePoint({ field: 'deliverables', quote: 'Just a simple website' }),
    ];
    const spec = getClarifyOptionsForField('deliverables', points);
    expect(spec?.kind).toBe('simple');
    expect(spec?.options.map((o) => `${o.letter}. ${o.label}`)).toEqual([
      'A. Fewer pages',
      'B. Fewer features',
      'C. Plain design',
      'D. Other',
    ]);
    expect(spec?.options[3]?.isOther).toBe(true);
    expect(getClarifyOptionsForField('style', points)).toBeNull();
  });

  it('prioritizes conflicts over date, style, or simple options', () => {
    const points = [
      makePoint({ field: 'timeline', quote: 'Need it ASAP, 15 January or 30 January' }),
    ];
    const conflicts: SessionConflict[] = [
      {
        field: 'timeline',
        kind: 'date',
        label: 'launch date',
        quotes: ['15 January', '30 January'],
        message: 'Conflicting dates found: "15 January" vs "30 January".',
        resolved: false,
      },
    ];

    const spec = getClarifyOptionsForField('timeline', points, conflicts);
    expect(spec?.kind).toBe('conflict');
    expect(spec?.isConflict).toBe(true);
    expect(spec?.options.map((o) => `${o.letter}. ${o.label}`)).toEqual([
      'A. 15 January',
      'B. 30 January',
    ]);
  });

  it('returns conflict options for page count conflicts', () => {
    const conflicts: SessionConflict[] = [
      {
        field: 'pages',
        kind: 'count',
        label: 'page',
        quotes: ['5 pages', '8 pages'],
        message: 'Conflicting page counts found: "5 pages" vs "8 pages".',
        resolved: false,
      },
    ];

    const spec = getClarifyOptionsForField('pages', [], conflicts);
    expect(spec?.kind).toBe('conflict');
    expect(spec?.options.map((o) => `${o.letter}. ${o.label}`)).toEqual([
      'A. 5 pages',
      'B. 8 pages',
    ]);
  });

  it('finds client choice point for Undo state', () => {
    const chosen = makePoint({
      field: 'style',
      status: 'confirmed',
      value: 'Minimal',
      quote: 'clean',
      chosenByClient: true,
    });
    expect(getClientChoiceForField('style', [chosen])).toEqual(chosen);
    expect(getClientChoiceForField('budget', [chosen])).toBeNull();
  });
});

describe('formatDateChoice', () => {
  it('formats YYYY-MM-DD as "15 January 2027"', () => {
    expect(formatDateChoice('2027-01-15')).toBe('15 January 2027');
    expect(formatDateChoice('2026-12-03')).toBe('3 December 2026');
  });

  it('rejects invalid calendar dates', () => {
    expect(formatDateChoice('2027-02-30')).toBeNull();
    expect(formatDateChoice('not-a-date')).toBeNull();
    expect(formatDateChoice('')).toBeNull();
  });
});

describe('formatQuestionsForCopy with clarify options', () => {
  it('includes A/B/C options and exact-date hint while leaving normal questions plain', () => {
    const points: Point[] = [
      makePoint({ field: 'style', quote: 'clean design' }),
      makePoint({ field: 'timeline', quote: 'ASAP' }),
      makePoint({ field: 'budget', quote: null, status: 'missing' }),
    ];
    const conflicts: SessionConflict[] = [
      {
        field: 'pages',
        kind: 'count',
        label: 'page',
        quotes: ['5 pages', '8 pages'],
        message: 'Conflicting page counts found: "5 pages" vs "8 pages".',
        resolved: false,
      },
    ];
    const questions: Question[] = [
      { field: 'style', text: 'Which style do you mean by clean?', priority: 1 },
      { field: 'pages', text: 'Which page count should we plan for?', priority: 2 },
      { field: 'timeline', text: 'When should it launch?', priority: 3 },
      { field: 'budget', text: 'What is your budget?', priority: 4 },
    ];

    expect(formatQuestionsForCopy(questions, points, conflicts)).toBe(
      [
        '1. Which style do you mean by clean?',
        '   A. Minimal',
        '   B. Bold',
        '   C. Corporate',
        '2. Which page count should we plan for?',
        '   A. 5 pages',
        '   B. 8 pages',
        '3. When should it launch? (please share an exact date)',
        '4. What is your budget?',
      ].join('\n'),
    );
  });
});

describe('storage persistence for client choices and conflicts', () => {
  it('round-trips chosenByClient, previousSnapshot, and conflicts', () => {
    const storage = createMemoryStorage();
    const saved = upsertDraft(
      [],
      {
        id: 'draft-1',
        updatedAt: '2026-12-30T04:00:00.000Z',
        session: {
          originalText: 'Need a clean website, 5 pages or 8 pages.',
          maskedText: 'Need a clean website, 5 pages or 8 pages.',
          maskCounts: { email: 0, phone: 0, link: 0, key: 0 },
          analysis: {
            projectTitle: 'Website',
            points: [
              {
                field: 'style',
                status: 'confirmed',
                value: 'Minimal',
                quote: 'clean',
                note: 'Vague term',
                verified: true,
                span: [7, 12],
                editedByUser: false,
                chosenByClient: true,
                previousSnapshot: {
                  status: 'unclear',
                  value: null,
                  quote: 'clean',
                  span: [7, 12],
                  note: 'Vague term',
                  verified: true,
                  editedByUser: false,
                },
              },
            ],
            questions: [],
          },
          conflictMessages: [],
          conflicts: [
            {
              field: 'pages',
              kind: 'count',
              label: 'page',
              quotes: ['5 pages', '8 pages'],
              message: 'Conflicting page counts found: "5 pages" vs "8 pages".',
              resolved: true,
            },
          ],
          isFallback: false,
        },
      },
      storage,
    );

    expect(saved.error).toBeNull();
    const loaded = loadDrafts(storage);
    expect(loaded.error).toBeNull();
    expect(loaded.drafts[0]?.session.analysis.points[0]?.chosenByClient).toBe(true);
    expect(
      loaded.drafts[0]?.session.analysis.points[0]?.previousSnapshot?.status,
    ).toBe('unclear');
    expect(loaded.drafts[0]?.session.conflicts?.[0]?.resolved).toBe(true);
  });
});

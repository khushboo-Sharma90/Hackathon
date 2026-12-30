import { describe, expect, it } from 'vitest';
import {
  applyReplyProposal,
  applyScopeChange,
  countOpenFields,
  createBriefVersion,
  diffBriefAgainstVersion,
  getDisplayValueForField,
  getLatestVersion,
  hasChangesSinceVersion,
} from '../src/lib/versions.ts';
import type {
  Analysis,
  Point,
  ReplyProposal,
  ScopeChangeItem,
} from '../src/shared/types.ts';

function makePoint(overrides: Partial<Point> & Pick<Point, 'field'>): Point {
  return {
    status: 'missing',
    value: null,
    quote: null,
    note: '',
    verified: false,
    span: null,
    editedByUser: false,
    ...overrides,
  };
}

describe('versions helpers (Part A)', () => {
  it('counts open (non-confirmed) fields out of 7', () => {
    const points = [
      makePoint({ field: 'deliverables', status: 'confirmed', value: 'Contact form' }),
      makePoint({ field: 'style', status: 'unclear', quote: 'clean' }),
    ];
    expect(countOpenFields(points)).toBe(6);
    expect(getDisplayValueForField(points, 'deliverables')).toBe('Contact form');
    expect(getDisplayValueForField(points, 'style')).toBe('To be confirmed');
  });

  it('creates an immutable locked v1 version snapshot', () => {
    const analysis: Analysis = {
      projectTitle: 'Clinic Site',
      points: [
        makePoint({ field: 'deliverables', status: 'confirmed', value: 'Booking form' }),
      ],
      questions: [],
    };
    const v1 = createBriefVersion(
      [],
      analysis,
      'agreed',
      'Initial agreed baseline',
      new Date('2026-12-30T05:00:00.000Z'),
    );

    expect(v1.label).toBe('v1');
    expect(v1.versionNumber).toBe(1);
    expect(v1.reason).toBe('agreed');
    expect(v1.scoreConfirmed).toBe(1);
    expect(v1.scoreTotal).toBe(7);

    // Mutating original analysis does not mutate v1
    analysis.points[0]!.value = 'Changed later';
    expect(v1.points[0]?.value).toBe('Booking form');
  });

  it('applies accepted reply proposal without mutating input points', () => {
    const points = [
      makePoint({ field: 'budget', status: 'missing', value: null }),
    ];
    const proposal: ReplyProposal = {
      id: 'reply-0-budget',
      field: 'budget',
      oldValue: 'To be confirmed',
      newValue: 'Rs 60,000',
      quote: 'budget is Rs 60,000',
      note: 'Client stated budget',
      verified: true,
      status: 'pending',
    };

    const next = applyReplyProposal(points, proposal);
    expect(points[0]?.status).toBe('missing');
    expect(next[0]?.status).toBe('confirmed');
    expect(next[0]?.value).toBe('Rs 60,000');
    expect(next[0]?.editedByUser).toBe(true);
  });

  it('applies approved new, changed, and removed scope changes immutably', () => {
    const basePoints = [
      makePoint({ field: 'pages', status: 'confirmed', value: '5 pages' }),
    ];

    const addItem: ScopeChangeItem = {
      id: 'sc-1',
      label: 'new',
      field: 'deliverables',
      summary: 'Blog section',
      oldValue: 'To be confirmed',
      newValue: 'Blog section',
      quote: 'also add blog section',
      note: '',
      verified: true,
      status: 'pending',
    };
    const afterAdd = applyScopeChange(basePoints, addItem);
    expect(basePoints).toHaveLength(1);
    expect(afterAdd).toHaveLength(2);
    expect(afterAdd[1]?.value).toBe('Blog section');

    const changeItem: ScopeChangeItem = {
      ...addItem,
      id: 'sc-2',
      label: 'changed',
      field: 'pages',
      summary: 'Change to 8 pages',
      oldValue: '5 pages',
      newValue: '8 pages',
    };
    const afterChange = applyScopeChange(afterAdd, changeItem);
    expect(afterAdd[0]?.value).toBe('5 pages');
    expect(afterChange[0]?.value).toBe('8 pages');

    const removeItem: ScopeChangeItem = {
      ...addItem,
      id: 'sc-3',
      label: 'removed',
      field: 'pages',
      summary: 'Drop extra pages',
      newValue: null,
    };
    const afterRemove = applyScopeChange(afterChange, removeItem);
    expect(afterRemove[0]?.status).toBe('missing');
    expect(afterRemove[0]?.value).toBeNull();
  });

  it('detects drift since the latest saved version and fills an open field via Scope Guard', () => {
    const v1Analysis: Analysis = {
      projectTitle: 'Studio Site',
      points: [
        makePoint({ field: 'deliverables', status: 'confirmed', value: 'Portfolio' }),
        makePoint({ field: 'budget', status: 'missing', value: null }),
      ],
      questions: [],
    };
    const v1 = createBriefVersion([], v1Analysis, 'agreed', 'Initial agreed brief');
    expect(hasChangesSinceVersion(v1Analysis, v1)).toBe(false);

    // Fill open budget field through Scope Guard
    const budgetChange: ScopeChangeItem = {
      id: 'sc-budget',
      label: 'changed',
      field: 'budget',
      summary: 'Budget set to Rs 50,000',
      oldValue: 'To be confirmed',
      newValue: 'Rs 50,000',
      quote: 'budget is Rs 50,000',
      note: 'Client confirmed budget',
      verified: true,
      status: 'pending',
    };
    const nextPoints = applyScopeChange(v1Analysis.points, budgetChange);
    const v2Analysis: Analysis = { ...v1Analysis, points: nextPoints };

    expect(hasChangesSinceVersion(v2Analysis, v1)).toBe(true);
    const diff = diffBriefAgainstVersion(v2Analysis, v1);
    expect(diff.fields).toHaveLength(1);
    expect(diff.fields[0]).toEqual({
      field: 'budget',
      label: 'Budget',
      savedValue: 'To be confirmed',
      currentValue: 'Rs 50,000',
    });

    const v2 = createBriefVersion([v1], v2Analysis, 'scope_change', 'Budget confirmed');
    expect(v1.points[1]?.status).toBe('missing');
    expect(v2.label).toBe('v2');
    expect(v2.points[1]?.value).toBe('Rs 50,000');
    expect(getLatestVersion([v1, v2])?.label).toBe('v2');
  });
});

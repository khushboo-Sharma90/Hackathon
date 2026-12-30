import { describe, expect, it } from 'vitest';
import {
  buildBrief,
  formatBriefForCopy,
  formatQuestionsForCopy,
} from '../src/lib/brief.ts';
import { calculateScore } from '../src/lib/score.ts';
import { TO_BE_CONFIRMED, type Analysis, type Point } from '../src/shared/types.ts';

function sampleAnalysis(): Analysis {
  const points: Point[] = [
    {
      field: 'deliverables',
      status: 'confirmed',
      value: 'Contact form',
      quote: 'contact form',
      note: 'Stated clearly',
      verified: true,
      span: [29, 41],
      editedByUser: false,
    },
    {
      field: 'deliverables',
      status: 'unclear',
      value: null,
      quote: 'some animations',
      note: 'Vague scope',
      verified: true,
      span: null,
      editedByUser: false,
    },
    {
      field: 'style',
      status: 'unclear',
      value: null,
      quote: 'modern',
      note: 'Subjective',
      verified: true,
      span: [7, 13],
      editedByUser: false,
    },
    {
      field: 'timeline',
      status: 'unclear',
      value: null,
      quote: 'ASAP',
      note: 'Vague date',
      verified: true,
      span: [43, 47],
      editedByUser: false,
    },
  ];

  return {
    projectTitle: 'Website',
    points,
    questions: [
      { field: 'pages', text: 'Which pages do you need?', priority: 2 },
      { field: 'timeline', text: 'What date should it go live?', priority: 1 },
    ],
  };
}

describe('calculateScore', () => {
  it('computes confirmed fields out of 7 and formats label (Acceptance #1)', () => {
    const score = calculateScore(sampleAnalysis().points);

    expect(score.confirmed).toBe(1);
    expect(score.total).toBe(7);
    expect(score.ratio).toBeCloseTo(1 / 7);
    expect(score.label).toBe('1 of 7 confirmed');
    expect(score.fieldStatuses.deliverables).toBe('confirmed');
    expect(score.fieldStatuses.style).toBe('unclear');
    expect(score.fieldStatuses.budget).toBe('missing');
  });

  it('recalculates when a status changes', () => {
    const points = sampleAnalysis().points;
    points.push({
      field: 'budget',
      status: 'confirmed',
      value: '₹50,000',
      quote: '₹50,000',
      note: 'Edited',
      verified: true,
      span: null,
      editedByUser: true,
    });
    expect(calculateScore(points).label).toBe('2 of 7 confirmed');
  });
});

describe('buildBrief and formatters', () => {
  it('locks non-confirmed fields to "To be confirmed" and keeps only confirmed deliverables in checklist', () => {
    const brief = buildBrief(sampleAnalysis());

    expect(brief.projectTitle).toBe('Website');
    expect(brief.scoreLabel).toBe('1 of 7 confirmed');
    expect(brief.fields).toHaveLength(7);

    const deliverables = brief.fields.find((f) => f.key === 'deliverables');
    expect(deliverables?.displayValue).toBe('Contact form');

    for (const key of ['style', 'pages', 'content', 'timeline', 'budget', 'acceptance']) {
      const field = brief.fields.find((f) => f.key === key);
      expect(field?.displayValue).toBe(TO_BE_CONFIRMED);
    }

    // Checklist contains ONLY confirmed deliverables
    expect(brief.checklist).toHaveLength(1);
    expect(brief.checklist[0]?.text).toBe('Contact form');
  });

  it('formats questions in priority order and handles empty list', () => {
    const text = formatQuestionsForCopy(sampleAnalysis().questions);
    expect(text).toBe(
      '1. What date should it go live?\n2. Which pages do you need?',
    );
    expect(formatQuestionsForCopy([])).toBe('No open questions');
  });

  it('formats plain-text brief with checklist items', () => {
    const brief = buildBrief(sampleAnalysis());
    const text = formatBriefForCopy(brief);

    expect(text).toContain('Project Brief: Website');
    expect(text).toContain('Status: 1 of 7 confirmed');
    expect(text).toContain('Budget: To be confirmed');
    expect(text).toContain('[ ] Contact form');
  });
});

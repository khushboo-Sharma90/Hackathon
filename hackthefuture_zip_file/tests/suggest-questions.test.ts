import { describe, expect, it } from 'vitest';
import { formatQuestionsForCopy } from '../src/lib/brief.ts';
import {
  filterSuggestedQuestions,
  isDuplicateQuestion,
  MAX_TOTAL_QUESTIONS,
  QUESTION_LIMIT_MESSAGE,
} from '../src/lib/suggestQuestions.ts';
import type { Point, Question } from '../src/shared/types.ts';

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

describe('suggestQuestions helpers', () => {
  it('allows up to 10 total client questions with a clear limit message', () => {
    expect(MAX_TOTAL_QUESTIONS).toBe(10);
    expect(QUESTION_LIMIT_MESSAGE).toBe(
      'Question limit reached. Remove one to add another.',
    );
  });

  it('detects duplicate questions ignoring case, punctuation, and spacing', () => {
    const existing: Question[] = [
      { field: 'budget', text: 'What is your budget?', priority: 1 },
    ];
    expect(isDuplicateQuestion('what is your budget', existing)).toBe(true);
    expect(isDuplicateQuestion('  WHAT   is your budget?! ', existing)).toBe(true);
    expect(isDuplicateQuestion('When should the site launch?', existing)).toBe(false);
  });

  it('skips duplicates and already-answered (confirmed) fields and caps at 5', () => {
    const existing: Question[] = [
      { field: 'timeline', text: 'What is your launch date?', priority: 1 },
    ];
    const points: Point[] = [
      makePoint({ field: 'budget', status: 'confirmed', value: 'Rs 50,000' }),
      makePoint({ field: 'timeline', status: 'unclear', quote: 'soon' }),
      makePoint({ field: 'pages', status: 'missing' }),
      makePoint({ field: 'content', status: 'missing' }),
      makePoint({ field: 'style', status: 'unclear', quote: 'modern' }),
      makePoint({ field: 'acceptance', status: 'missing' }),
      makePoint({ field: 'deliverables', status: 'missing' }),
    ];

    const filtered = filterSuggestedQuestions(
      [
        { field: 'budget', text: 'What budget range do you have?' }, // confirmed -> skip
        { field: 'timeline', text: 'What is your launch date' }, // duplicate -> skip
        { field: 'pages', text: 'How many pages do you need?' },
        { field: 'pages', text: 'How many pages do you need?' }, // batch duplicate -> skip
        { field: 'content', text: 'Who will provide the text and images?' },
        { field: 'style', text: 'Do you have reference websites?' },
        { field: 'acceptance', text: 'Who signs off on completion?' },
        { field: 'deliverables', text: 'Do you need a contact form?' },
        { field: 'deliverables', text: 'Do you need analytics?' }, // over 5 -> cap
      ],
      existing,
      points,
    );

    expect(filtered).toHaveLength(5);
    expect(filtered.map((q) => q.text)).toEqual([
      'How many pages do you need?',
      'Who will provide the text and images?',
      'Do you have reference websites?',
      'Who signs off on completion?',
      'Do you need a contact form?',
    ]);
  });

  it('includes added suggested questions in Copy questions output', () => {
    const questions: Question[] = [
      { field: 'pages', text: 'How many pages do you need?', priority: 1 },
      { field: 'content', text: 'Who will provide the text and images?', priority: 2 },
    ];
    expect(formatQuestionsForCopy(questions)).toBe(
      '1. How many pages do you need?\n2. Who will provide the text and images?',
    );
  });
});

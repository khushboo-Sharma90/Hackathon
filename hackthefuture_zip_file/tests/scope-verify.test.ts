import { describe, expect, it } from 'vitest';
import {
  canCreateVersionFromScopeChange,
  isQuoteInText,
  isSameBriefValue,
  refineScopeLabelFromQuote,
  verifyReplyProposals,
  verifyScopeChanges,
} from '../src/lib/scopeVerify.ts';
import type { Point } from '../src/shared/types.ts';

describe('scopeVerify helpers (Part A)', () => {
  it('verifies quotes against masked reply text ignoring whitespace and curly quotes', () => {
    expect(
      isQuoteInText('budget is “50k”', 'Sure, my   budget is "50k" total.'),
    ).toBe(true);
    expect(isQuoteInText('budget is 90k', 'Sure, my budget is 50k total.')).toBe(
      false,
    );
  });

  it('computes oldValue and flags unverified quotes', () => {
    const currentPoints: Point[] = [
      {
        field: 'timeline',
        status: 'confirmed',
        value: '20 January 2027',
        quote: '20 January',
        note: '',
        verified: true,
        span: null,
        editedByUser: false,
      },
    ];

    const verified = verifyReplyProposals(
      [
        {
          field: 'timeline',
          newValue: '25 January 2027',
          quote: 'move launch to 25 January 2027',
          note: 'Client updated deadline',
        },
        {
          field: 'budget',
          newValue: 'Rs 40,000',
          quote: 'fake quote not in reply',
          note: 'Should be flagged',
        },
      ],
      'Hi, can we move launch to 25 January 2027? Thanks.',
      currentPoints,
    );

    expect(verified[0]?.oldValue).toBe('20 January 2027');
    expect(verified[0]?.verified).toBe(true);
    expect(verified[0]?.status).toBe('pending');

    expect(verified[1]?.oldValue).toBe('To be confirmed');
    expect(verified[1]?.verified).toBe(false);
    expect(verified[1]?.note).toContain('Unverified quote');
  });
});

describe('Scope Guard verification (Part B)', () => {
  it('downgrades unverified quotes to unclear and computes oldValue', () => {
    const agreedPoints: Point[] = [
      {
        field: 'pages',
        status: 'confirmed',
        value: '5 pages',
        quote: '5 pages',
        note: '',
        verified: true,
        span: null,
        editedByUser: false,
      },
    ];

    const results = verifyScopeChanges(
      [
        {
          label: 'changed',
          field: 'pages',
          summary: 'Increase pages to 8',
          newValue: '8 pages',
          quote: 'make it 8 pages instead',
          note: 'Client asked for more pages',
        },
        {
          label: 'new',
          field: 'deliverables',
          summary: 'Add dark mode',
          newValue: 'Dark mode',
          quote: 'not in the message',
          note: 'Hallucinated quote',
        },
      ],
      'Hey, please make it 8 pages instead. Thanks!',
      agreedPoints,
    );

    expect(results[0]?.label).toBe('changed');
    expect(results[0]?.oldValue).toBe('5 pages');
    expect(results[0]?.verified).toBe(true);

    expect(results[1]?.label).toBe('unclear');
    expect(results[1]?.verified).toBe(false);
    expect(canCreateVersionFromScopeChange(results[0]!)).toBe(true);
    expect(canCreateVersionFromScopeChange(results[1]!)).toBe(false);
  });

  it('only allows new, changed, and removed with a field to create versions', () => {
    const base = {
      id: 's1',
      field: 'deliverables' as const,
      summary: 'Test item',
      oldValue: '—',
      newValue: 'Item',
      quote: 'item',
      note: '',
      verified: true,
      status: 'pending' as const,
    };

    expect(canCreateVersionFromScopeChange({ ...base, label: 'new' })).toBe(true);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'changed' })).toBe(true);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'removed' })).toBe(true);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'already_agreed' })).toBe(false);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'question' })).toBe(false);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'unclear' })).toBe(false);
    expect(canCreateVersionFromScopeChange({ ...base, label: 'new', field: null })).toBe(false);
  });

  it('detects when old and new brief values are the same', () => {
    expect(isSameBriefValue('5 pages', '  5   Pages ')).toBe(true);
    expect(isSameBriefValue('Rs 50,000', 'Rs 60,000')).toBe(false);
    expect(isSameBriefValue('To be confirmed', 'Rs 50,000')).toBe(false);
  });

  it('refines polite capability questions to Question while keeping clear requests as New', () => {
    expect(
      refineScopeLabelFromQuote('new', 'Can you also help with SEO setup?'),
    ).toBe('question');
    expect(
      refineScopeLabelFromQuote('new', 'Do you also do logo design?'),
    ).toBe('question');
    expect(
      refineScopeLabelFromQuote('new', 'Could you handle hosting support?'),
    ).toBe('question');
    expect(
      refineScopeLabelFromQuote('new', 'Can you please add a login page?'),
    ).toBe('new');
    expect(
      refineScopeLabelFromQuote('new', 'Please include a blog section.'),
    ).toBe('new');
    expect(
      refineScopeLabelFromQuote('unclear', 'Maybe something with SEO?'),
    ).toBe('unclear');
  });

  it('never lets a Question item create a version until relabelled', () => {
    const [item] = verifyScopeChanges(
      [
        {
          label: 'new',
          field: 'deliverables',
          summary: 'SEO help',
          newValue: 'SEO',
          quote: 'Can you also help with SEO?',
          note: 'Client asked politely',
        },
      ],
      'Hi, Can you also help with SEO?',
      [],
    );
    expect(item?.label).toBe('question');
    expect(canCreateVersionFromScopeChange(item!)).toBe(false);
    expect(canCreateVersionFromScopeChange({ ...item!, label: 'new' })).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import {
  UNVERIFIED_LABEL,
  findQuoteInMaskedText,
  isValueSupportedByQuote,
  verifyAnalysis,
} from '../src/lib/grounding.ts';
import { maskSensitiveData } from '../src/lib/mask.ts';
import type { AiAnalysis } from '../src/shared/types.ts';

describe('findQuoteInMaskedText', () => {
  it('matches quotes despite curly quotes and extra whitespace', () => {
    const masked = 'Client said \u201Cmodern   website\u201D with a contact form.';
    const span = findQuoteInMaskedText(masked, '"modern website"');
    expect(span).not.toBeNull();
    expect(masked.slice(span![0], span![1])).toBe('\u201Cmodern   website\u201D');
  });

  it('returns null when quote is paraphrased or absent', () => {
    const masked = 'Need a modern website with a contact form.';
    expect(findQuoteInMaskedText(masked, 'build a responsive contact page')).toBeNull();
  });
});

describe('isValueSupportedByQuote', () => {
  it('accepts numbers, amounts, and months present in the quote', () => {
    expect(isValueSupportedByQuote('₹50,000', 'Budget is ₹50,000')).toBe(true);
    expect(isValueSupportedByQuote('5 pages', 'around 5 pages total')).toBe(true);
    expect(isValueSupportedByQuote('15 January', 'launch by 15 Jan')).toBe(true);
  });

  it('rejects unsupported numbers, dates, or lakh claims', () => {
    expect(isValueSupportedByQuote('₹80,000', 'Budget is ₹50,000')).toBe(false);
    expect(isValueSupportedByQuote('10 pages', '5 pages site')).toBe(false);
    expect(isValueSupportedByQuote('15 January', 'launch by January')).toBe(false);
    expect(isValueSupportedByQuote('15 February', 'launch by 15 January')).toBe(false);
    expect(isValueSupportedByQuote('2 lakh', 'budget is 2k')).toBe(false);
  });
});

describe('verifyAnalysis', () => {
  it('verifies Acceptance #1 and fills omitted fields as missing', () => {
    const original =
      'Need a modern website with a contact form, ASAP. Mail me: priya@example.com';
    const masked = maskSensitiveData(original);

    const mockAi: AiAnalysis = {
      projectTitle: 'Website',
      points: [
        {
          field: 'deliverables',
          status: 'confirmed',
          value: 'Contact form',
          quote: 'contact form',
          note: 'Stated clearly',
        },
        {
          field: 'style',
          status: 'unclear',
          value: 'modern',
          quote: 'modern',
          note: 'Subjective style term',
        },
        {
          field: 'timeline',
          status: 'unclear',
          value: 'ASAP',
          quote: 'ASAP',
          note: 'No concrete date',
        },
      ],
      questions: [
        { field: 'timeline', text: 'What date should it go live?', priority: 1 },
        { field: 'pages', text: 'Which pages do you need?', priority: 2 },
        { field: 'deliverables', text: 'Should be filtered out since confirmed', priority: 3 },
      ],
    };

    const result = verifyAnalysis(mockAi, masked.maskedText, masked.offsetMap);

    const deliverable = result.points.find((p) => p.field === 'deliverables');
    expect(deliverable?.status).toBe('confirmed');
    expect(deliverable?.verified).toBe(true);
    expect(original.slice(deliverable!.span![0], deliverable!.span![1])).toBe(
      'contact form',
    );

    const style = result.points.find((p) => p.field === 'style');
    expect(style?.status).toBe('unclear');
    expect(style?.value).toBeNull();
    expect(style?.verified).toBe(true);

    // Omitted fields are added as missing
    for (const field of ['pages', 'content', 'budget', 'acceptance'] as const) {
      const point = result.points.find((p) => p.field === field);
      expect(point?.status).toBe('missing');
      expect(point?.value).toBeNull();
      expect(point?.quote).toBeNull();
    }

    // Only questions for open fields remain
    expect(result.questions.map((q) => q.field)).toEqual(['timeline', 'pages']);
  });

  it('downgrades unverified/invented quotes to Unclear (unverified) (Acceptance #2)', () => {
    const masked = maskSensitiveData('Need a simple website soon.');
    const mockAi: AiAnalysis = {
      projectTitle: 'Website',
      points: [
        {
          field: 'budget',
          status: 'confirmed',
          value: '₹50,000',
          quote: 'budget is ₹50,000',
          note: 'Hallucinated quote',
        },
      ],
      questions: [],
    };

    const result = verifyAnalysis(mockAi, masked.maskedText, masked.offsetMap);
    const budget = result.points.find((p) => p.field === 'budget');

    expect(budget?.status).toBe('unclear');
    expect(budget?.value).toBeNull();
    expect(budget?.verified).toBe(false);
    expect(budget?.span).toBeNull();
    expect(budget?.note).toContain(UNVERIFIED_LABEL);
  });

  it('downgrades confirmed points whose value contains unsupported numbers', () => {
    const masked = maskSensitiveData('We need 5 pages.');
    const mockAi: AiAnalysis = {
      projectTitle: 'Website',
      points: [
        {
          field: 'pages',
          status: 'confirmed',
          value: '10 pages',
          quote: '5 pages',
          note: 'Wrong number in value',
        },
      ],
      questions: [],
    };

    const result = verifyAnalysis(mockAi, masked.maskedText, masked.offsetMap);
    const pages = result.points.find((p) => p.field === 'pages');

    expect(pages?.status).toBe('unclear');
    expect(pages?.value).toBeNull();
    expect(pages?.verified).toBe(false);
    expect(pages?.note).toContain(UNVERIFIED_LABEL);
  });

  it('forces missing points to have null value and null quote', () => {
    const masked = maskSensitiveData('Need a website.');
    const mockAi: AiAnalysis = {
      projectTitle: 'Website',
      points: [
        {
          field: 'budget',
          status: 'missing',
          value: '₹20,000',
          quote: 'website',
          note: 'Not mentioned',
        },
      ],
      questions: [],
    };

    const result = verifyAnalysis(mockAi, masked.maskedText, masked.offsetMap);
    const budget = result.points.find((p) => p.field === 'budget');
    expect(budget?.status).toBe('missing');
    expect(budget?.value).toBeNull();
    expect(budget?.quote).toBeNull();
  });

  it('maps verified quote spans accurately after masked email offsets', () => {
    const original = 'Contact priya@example.com for details. Sign-off by final checklist review.';
    const masked = maskSensitiveData(original);
    const mockAi: AiAnalysis = {
      projectTitle: 'Website',
      points: [
        {
          field: 'acceptance',
          status: 'confirmed',
          value: 'Final checklist review',
          quote: 'final checklist review',
          note: 'Stated clearly',
        },
      ],
      questions: [],
    };

    const result = verifyAnalysis(mockAi, masked.maskedText, masked.offsetMap);
    const acceptance = result.points.find((p) => p.field === 'acceptance');
    expect(acceptance?.span).not.toBeNull();
    expect(original.slice(acceptance!.span![0], acceptance!.span![1])).toBe(
      'final checklist review',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { buildBrief, buildLocalFallbackAnalysis } from '../src/lib/brief.ts';
import { detectConflicts } from '../src/lib/conflicts.ts';
import { maskSensitiveData } from '../src/lib/mask.ts';
import { calculateScore } from '../src/lib/score.ts';
import { FIELD_KEYS, TO_BE_CONFIRMED } from '../src/shared/types.ts';

describe('buildLocalFallbackAnalysis', () => {
  it('never marks any point confirmed and labels untouched fields "Not checked by AI"', () => {
    const original =
      'Need a modern website with a contact form, ASAP. Budget is ₹50,000. Mail me: priya@example.com';
    const masked = maskSensitiveData(original);

    const analysis = buildLocalFallbackAnalysis(masked.maskedText, masked.offsetMap);
    const score = calculateScore(analysis.points);
    const brief = buildBrief(analysis);

    expect(score.confirmed).toBe(0);
    expect(score.label).toBe('0 of 7 confirmed');
    expect(analysis.points.every((p) => p.status !== 'confirmed')).toBe(true);

    // Detected vague words & budget appear as unclear
    expect(analysis.points.some((p) => p.field === 'style' && p.status === 'unclear' && p.quote === 'modern')).toBe(true);
    expect(analysis.points.some((p) => p.field === 'timeline' && p.status === 'unclear' && p.quote === 'ASAP')).toBe(true);
    expect(analysis.points.some((p) => p.field === 'budget' && p.status === 'unclear' && p.quote === '₹50,000')).toBe(true);

    // Untouched fields show missing with exact note
    const contentPoint = analysis.points.find((p) => p.field === 'content');
    expect(contentPoint?.status).toBe('missing');
    expect(contentPoint?.note).toBe('Not checked by AI');

    // All 7 fields exist in the brief and read "To be confirmed"
    expect(brief.fields).toHaveLength(FIELD_KEYS.length);
    for (const field of brief.fields) {
      expect(field.displayValue).toBe(TO_BE_CONFIRMED);
    }

    // Provides up to 5 fallback questions
    expect(analysis.questions.length).toBeGreaterThanOrEqual(1);
    expect(analysis.questions.length).toBeLessThanOrEqual(5);
  });

  it('works cleanly with conflict detection in fallback mode', () => {
    const original = 'Need 5 pages, actually make it 8 pages.';
    const masked = maskSensitiveData(original);

    const fallback = buildLocalFallbackAnalysis(masked.maskedText, masked.offsetMap);
    const checked = detectConflicts(masked.maskedText, masked.offsetMap, fallback.points);

    expect(checked.conflicts).toHaveLength(1);
    expect(checked.conflicts[0]?.field).toBe('pages');
    expect(checked.points.every((p) => p.status !== 'confirmed')).toBe(true);
  });
});

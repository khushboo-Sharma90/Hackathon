import { describe, expect, it } from 'vitest';
import { prescanText } from '../src/lib/prescan.ts';

describe('prescanText', () => {
  it('detects vague words from the default list', () => {
    const input = 'Need a modern website with a contact form, ASAP. Make it simple and nice.';
    const result = prescanText(input);

    expect(result.vagueWords.map((m) => m.normalized)).toEqual([
      'modern',
      'asap',
      'simple',
      'nice',
    ]);
    for (const match of result.vagueWords) {
      expect(input.slice(match.span[0], match.span[1])).toBe(match.text);
    }
  });

  it('supports a custom editable list of vague words', () => {
    const result = prescanText('Make it snappy and modern.', {
      vagueWords: ['snappy'],
    });
    expect(result.vagueWords.map((m) => m.normalized)).toEqual(['snappy']);
  });

  it('detects dates and durations', () => {
    const input =
      'Draft by 15 January, final launch on 2026-12-29 or 05/01/2027, ideally in 2 weeks (next week).';
    const result = prescanText(input);

    const found = result.dates.map((m) => m.normalized);
    expect(found).toContain('15 january');
    expect(found).toContain('2026-12-29');
    expect(found).toContain('05/01/2027');
    expect(found).toContain('in 2 weeks');
    expect(found).toContain('next week');
  });

  it('detects budgets including ₹, Rs, k, and lakh without duplicates', () => {
    const input = 'Budget is ₹50,000, or Rs 1.5 lakh. Max ceiling around 75k.';
    const result = prescanText(input);

    const found = result.budgets.map((m) => m.text);
    expect(found).toEqual(['₹50,000', 'Rs 1.5 lakh', '75k']);
  });

  it('does not treat metric units like 10km as budget', () => {
    const result = prescanText('Office is 10km away and banner is 50k px.');
    expect(result.budgets).toHaveLength(0);
  });

  it('detects page and item counts including number words', () => {
    const input = 'Need 5 pages, actually make it 8 pages with two landing pages and 3 revisions.';
    const result = prescanText(input);

    expect(result.counts.map((m) => m.normalized)).toEqual([
      '5 pages',
      '8 pages',
      'two landing pages',
      '3 revisions',
    ]);
  });

  it('ignores masking placeholders', () => {
    const input = 'Reach me at [EMAIL_1] or [PHONE_1] with [LINK_1] and [KEY_1].';
    const result = prescanText(input);
    expect(result.all).toHaveLength(0);
  });

  it('returns combined matches sorted by start offset', () => {
    const input = 'Modern 5 pages by 15 January for ₹50,000 ASAP';
    const result = prescanText(input);
    const starts = result.all.map((m) => m.span[0]);
    const sorted = [...starts].sort((a, b) => a - b);
    expect(starts).toEqual(sorted);
    expect(result.all).toHaveLength(5);
  });
});

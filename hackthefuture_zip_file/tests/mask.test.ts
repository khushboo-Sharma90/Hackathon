import { describe, expect, it } from 'vitest';
import { mapMaskedSpanToOriginal, maskSensitiveData } from '../src/lib/mask.ts';

describe('maskSensitiveData', () => {
  it('masks email addresses with numbered placeholders', () => {
    const input = 'Need a website. Mail me: priya@example.com or cc team@studio.co.in';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe(
      'Need a website. Mail me: [EMAIL_1] or cc [EMAIL_2]',
    );
    expect(result.counts.email).toBe(2);
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]?.original).toBe('priya@example.com');
  });

  it('reuses the same placeholder for repeated identical emails', () => {
    const input = 'Email priya@example.com today, or resend to priya@example.com.';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe(
      'Email [EMAIL_1] today, or resend to [EMAIL_1].',
    );
    expect(result.counts.email).toBe(1);
    expect(result.entries).toHaveLength(2);
  });

  it('masks Indian phone formats without masking ₹50,000 budget', () => {
    const input =
      'Call +91 98765 43210 or text 9876543210. Budget is ₹50,000 for the site.';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe(
      'Call [PHONE_1] or text [PHONE_2]. Budget is ₹50,000 for the site.',
    );
    expect(result.maskedText).toContain('₹50,000');
    expect(result.counts.phone).toBe(2);
  });

  it('does not mask dates or Rs/INR/USD budgets', () => {
    const input =
      'Launch on 2026-12-29 or 15/01/2027. Budget Rs 1,50,000 (INR 150000, $2,000).';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe(input);
    expect(result.entries).toHaveLength(0);
  });

  it('masks URLs and trims trailing punctuation', () => {
    const input = 'See https://example.com/old-site, or www.mybrand.in.';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe('See [LINK_1], or [LINK_2].');
    expect(result.entries[0]?.original).toBe('https://example.com/old-site');
    expect(result.entries[1]?.original).toBe('www.mybrand.in');
  });

  it('masks API-key-like strings and labeled secrets', () => {
    const input =
      'Key is sk-proj-1234567890abcdef123456 and api_key=abcd1234efgh5678ijkl9012';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe('Key is [KEY_1] and api_key=[KEY_2]');
    expect(result.counts.key).toBe(2);
  });

  it('masks an entire URL even when it contains a secret query parameter', () => {
    const input = 'Preview at https://example.com?token=sk-proj-1234567890abcdef123456!';
    const result = maskSensitiveData(input);

    expect(result.maskedText).toBe('Preview at [LINK_1]!');
    expect(result.counts.link).toBe(1);
    expect(result.counts.key).toBe(0);
  });

  it('maps masked text spans accurately back to original offsets', () => {
    const input =
      'Need a modern website with a contact form, ASAP. Mail me: priya@example.com — launch soon!';
    const result = maskSensitiveData(input);

    // Substring before placeholder
    const phrase = 'contact form';
    const maskedIdx = result.maskedText.indexOf(phrase);
    const mappedBefore = mapMaskedSpanToOriginal(
      result.offsetMap,
      maskedIdx,
      maskedIdx + phrase.length,
    );
    expect(mappedBefore).not.toBeNull();
    expect(input.slice(mappedBefore![0], mappedBefore![1])).toBe(phrase);

    // Substring after placeholder (shifted because priya@example.com != [EMAIL_1])
    const afterPhrase = 'launch soon!';
    const afterMaskedIdx = result.maskedText.indexOf(afterPhrase);
    const mappedAfter = mapMaskedSpanToOriginal(
      result.offsetMap,
      afterMaskedIdx,
      afterMaskedIdx + afterPhrase.length,
    );
    expect(mappedAfter).not.toBeNull();
    expect(input.slice(mappedAfter![0], mappedAfter![1])).toBe(afterPhrase);

    // Span covering the placeholder itself
    const placeholder = '[EMAIL_1]';
    const phIdx = result.maskedText.indexOf(placeholder);
    const mappedPlaceholder = mapMaskedSpanToOriginal(
      result.offsetMap,
      phIdx,
      phIdx + placeholder.length,
    );
    expect(mappedPlaceholder).not.toBeNull();
    expect(input.slice(mappedPlaceholder![0], mappedPlaceholder![1])).toBe(
      'priya@example.com',
    );
  });

  it('returns null for out-of-range spans', () => {
    const result = maskSensitiveData('hello priya@example.com');
    expect(mapMaskedSpanToOriginal(result.offsetMap, -1, 3)).toBeNull();
    expect(mapMaskedSpanToOriginal(result.offsetMap, 5, 2)).toBeNull();
    expect(mapMaskedSpanToOriginal(result.offsetMap, 0, 999)).toBeNull();
  });

  it('handles empty input cleanly', () => {
    const result = maskSensitiveData('');
    expect(result.maskedText).toBe('');
    expect(result.entries).toHaveLength(0);
    expect(mapMaskedSpanToOriginal(result.offsetMap, 0, 0)).toEqual([0, 0]);
  });
});

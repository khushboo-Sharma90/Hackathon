import { describe, expect, it } from 'vitest';
import { detectConflicts } from '../src/lib/conflicts.ts';
import { maskSensitiveData } from '../src/lib/mask.ts';
import type { Point } from '../src/shared/types.ts';

function makePoint(overrides: Partial<Point> & Pick<Point, 'field' | 'status'>): Point {
  return {
    value: null,
    quote: null,
    note: '',
    verified: false,
    span: null,
    editedByUser: false,
    ...overrides,
  };
}

describe('detectConflicts', () => {
  it('flags conflicting page counts and downgrades pages to unclear (Acceptance #3)', () => {
    const input = 'Need 5 pages for the site. Actually make it 8 pages.';
    const masked = maskSensitiveData(input);
    const points: Point[] = [
      makePoint({
        field: 'pages',
        status: 'confirmed',
        value: '5 pages',
        quote: '5 pages',
        verified: true,
        span: [5, 12],
        note: 'Stated clearly',
      }),
    ];

    const result = detectConflicts(masked.maskedText, masked.offsetMap, points);

    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]?.field).toBe('pages');
    expect(result.conflicts[0]?.quotes).toEqual(['5 pages', '8 pages']);

    const pages = result.points.find((p) => p.field === 'pages');
    expect(pages?.status).toBe('unclear');
    expect(pages?.value).toBeNull();
    expect(pages?.note).toContain('5 pages');
    expect(pages?.note).toContain('8 pages');
  });

  it('flags conflicting launch dates in one message', () => {
    const input = 'Launch target is 15 January. Wait, make it live by 5 January.';
    const masked = maskSensitiveData(input);
    const points: Point[] = [
      makePoint({
        field: 'timeline',
        status: 'confirmed',
        value: '15 January',
        quote: '15 January',
        verified: true,
      }),
    ];

    const result = detectConflicts(masked.maskedText, masked.offsetMap, points);

    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]?.field).toBe('timeline');
    expect(result.conflicts[0]?.quotes).toEqual(['15 January', '5 January']);

    const timeline = result.points.find((p) => p.field === 'timeline');
    expect(timeline?.status).toBe('unclear');
    expect(timeline?.value).toBeNull();
  });

  it('does not flag equivalent counts or dates written differently', () => {
    const input = 'Need 5 pages (five pages) ready by 15 January (15th Jan).';
    const masked = maskSensitiveData(input);
    const points: Point[] = [
      makePoint({ field: 'pages', status: 'confirmed', value: '5 pages', quote: '5 pages' }),
      makePoint({ field: 'timeline', status: 'confirmed', value: '15 January', quote: '15 January' }),
    ];

    const result = detectConflicts(masked.maskedText, masked.offsetMap, points);
    expect(result.conflicts).toHaveLength(0);
    expect(result.points[0]?.status).toBe('confirmed');
    expect(result.points[1]?.status).toBe('confirmed');
  });

  it('flags conflicting durations of the same unit', () => {
    const input = 'We can finish in 2 weeks, or maybe within 4 weeks.';
    const masked = maskSensitiveData(input);
    const result = detectConflicts(masked.maskedText, masked.offsetMap, []);

    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]?.field).toBe('timeline');
    expect(result.points[0]?.status).toBe('unclear');
    expect(result.points[0]?.note).toContain('2 weeks');
    expect(result.points[0]?.note).toContain('4 weeks');
  });

  it('never overwrites points already edited by the user', () => {
    const input = 'Need 5 pages... make it 8 pages.';
    const masked = maskSensitiveData(input);
    const points: Point[] = [
      makePoint({
        field: 'pages',
        status: 'confirmed',
        value: '8 pages',
        quote: '8 pages',
        editedByUser: true,
        note: 'Confirmed with client on call',
      }),
    ];

    const result = detectConflicts(masked.maskedText, masked.offsetMap, points);
    expect(result.conflicts).toHaveLength(1);
    expect(result.points[0]?.status).toBe('confirmed');
    expect(result.points[0]?.value).toBe('8 pages');
  });
});

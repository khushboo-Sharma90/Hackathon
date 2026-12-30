import { describe, expect, it } from 'vitest';
import { formatScopeActionMessage } from '../src/lib/scopeFeedback.ts';
import type { ScopeChangeItem } from '../src/shared/types.ts';

const BASE_ITEM: ScopeChangeItem = {
  id: 'sc-1',
  label: 'changed',
  field: 'pages',
  summary: 'Change to 10 pages',
  oldValue: '8 pages',
  newValue: '10 pages',
  quote: 'make it 10 pages',
  note: '',
  verified: true,
  status: 'pending',
};

describe('formatScopeActionMessage', () => {
  it('formats changed message with old -> new and version label', () => {
    expect(formatScopeActionMessage('approve', BASE_ITEM, 'v2')).toBe(
      'Pages / scope size updated: 8 pages -> 10 pages. Saved as v2.',
    );
  });

  it('formats new item added message with version label', () => {
    expect(
      formatScopeActionMessage(
        'approve',
        { ...BASE_ITEM, label: 'new', field: 'deliverables', newValue: 'Login page' },
        'v3',
      ),
    ).toBe('Login page added to the brief. Saved as v3.');
  });

  it('formats removed item message with version label', () => {
    expect(
      formatScopeActionMessage(
        'approve',
        { ...BASE_ITEM, label: 'removed', field: 'pages', summary: 'Drop FAQ page' },
        'v4',
      ),
    ).toBe('Pages / scope size updated (Drop FAQ page removed). Saved as v4.');
  });

  it('formats reject and non-versioned approve messages', () => {
    expect(formatScopeActionMessage('reject', BASE_ITEM)).toBe(
      'Change rejected. Brief not changed.',
    );
    expect(
      formatScopeActionMessage('approve', { ...BASE_ITEM, label: 'already_agreed' }),
    ).toBe('Noted. Brief not changed.');
    expect(
      formatScopeActionMessage('approve', { ...BASE_ITEM, label: 'question' }),
    ).toBe('Noted. Brief not changed.');
  });
});

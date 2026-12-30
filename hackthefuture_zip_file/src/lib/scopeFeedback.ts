import {
  FIELD_LABELS,
  type ScopeChangeItem,
} from '../shared/types.ts';

/**
 * Formats the confirmation message shown after a Scope Guard action succeeds
 * and is persisted to local storage.
 */
export function formatScopeActionMessage(
  action: 'approve' | 'reject',
  item: ScopeChangeItem,
  createdVersionLabel?: string,
): string {
  if (action === 'reject') {
    return 'Change rejected. Brief not changed.';
  }

  if (item.label === 'already_agreed' || item.label === 'question') {
    return 'Noted. Brief not changed.';
  }

  const versionSuffix = createdVersionLabel
    ? ` Saved as ${createdVersionLabel}.`
    : '';
  const fieldName = item.field ? FIELD_LABELS[item.field] : 'Brief';

  if (item.label === 'new') {
    const label = (item.newValue ?? item.summary).trim();
    return `${label} added to the brief.${versionSuffix}`;
  }

  if (item.label === 'changed') {
    const nextVal = (item.newValue ?? item.summary).trim();
    return `${fieldName} updated: ${item.oldValue} -> ${nextVal}.${versionSuffix}`;
  }

  if (item.label === 'removed') {
    return `${fieldName} updated (${item.summary} removed).${versionSuffix}`;
  }

  return 'Noted. Brief not changed.';
}

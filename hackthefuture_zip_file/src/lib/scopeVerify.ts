import type {
  AiReplyProposal,
  AiScopeChangeItem,
  Point,
  ReplyProposal,
  ScopeChangeItem,
} from '../shared/types.ts';
import { getDisplayValueForField } from './versions.ts';

function normalizeForMatch(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function isQuoteInText(quote: string | null, maskedText: string): boolean {
  if (!quote) return false;
  const normQuote = normalizeForMatch(quote);
  if (!normQuote) return false;
  const normSource = normalizeForMatch(maskedText);
  return normSource.includes(normQuote);
}

/**
 * Returns true if two brief values represent the same text (case-insensitive,
 * collapsed whitespace).
 */
export function isSameBriefValue(a: string, b: string): boolean {
  return normalizeForMatch(a) === normalizeForMatch(b);
}

/**
 * Verifies every AI-suggested client reply proposal against the masked reply text.
 * Computes oldValue from the current brief and marks unmatched quotes as unverified.
 */
export function verifyReplyProposals(
  aiProposals: readonly AiReplyProposal[],
  maskedReplyText: string,
  currentPoints: readonly Point[],
): ReplyProposal[] {
  return aiProposals.map((item, idx) => {
    const verified = isQuoteInText(item.quote, maskedReplyText);
    const oldValue = getDisplayValueForField(currentPoints, item.field);
    return {
      id: `reply-${idx}-${item.field}`,
      field: item.field,
      oldValue,
      newValue: item.newValue.trim(),
      quote: item.quote?.trim() || null,
      note: verified
        ? item.note.trim() || 'Matched in client reply'
        : 'Unverified quote — please double-check before accepting.',
      verified,
      status: 'pending',
    };
  });
}

/**
 * Small deterministic guard to keep polite capability/availability questions
 * (e.g. "Can you also help with ...?") labelled as "question" rather than "new",
 * while keeping explicit requests ("Can you please add ...?") as "new".
 */
export function refineScopeLabelFromQuote(
  label: AiScopeChangeItem['label'],
  quote: string | null,
): AiScopeChangeItem['label'] {
  if (label !== 'new' || !quote) return label;
  const trimmed = quote.trim();
  if (!trimmed.endsWith('?')) return label;

  const isExplicitRequest =
    /\b(?:please\s+)?(?:add|include|build|create|put|make|implement|update|change|remove|drop|cancel)\b/i.test(
      trimmed,
    );
  const isCapabilityQuestion =
    /^(?:can|could|would|do|does|are|is|will)\s+(?:you|we|it)\b/i.test(trimmed) &&
    /\b(?:help\s+with|also\s+do|handle|support|offer|possible|available|assist\s+with)\b/i.test(
      trimmed,
    );

  if (isCapabilityQuestion && !isExplicitRequest) {
    return 'question';
  }
  return label;
}

/**
 * Verifies every AI-suggested scope change against the masked follow-up message.
 * Any item whose quote is not found in the message is downgraded to "unclear"
 * so the brief cannot change without explicit freelancer review.
 */
export function verifyScopeChanges(
  aiChanges: readonly AiScopeChangeItem[],
  maskedMessage: string,
  agreedPoints: readonly Point[],
): ScopeChangeItem[] {
  return aiChanges.map((item, idx) => {
    const verified = isQuoteInText(item.quote, maskedMessage);
    const oldValue = item.field
      ? getDisplayValueForField(agreedPoints, item.field)
      : '—';
    const refinedLabel = verified
      ? refineScopeLabelFromQuote(item.label, item.quote)
      : 'unclear';

    return {
      id: `scope-${idx}-${item.field ?? 'general'}`,
      label: refinedLabel,
      field: item.field,
      summary: item.summary.trim(),
      oldValue,
      newValue: item.newValue?.trim() || null,
      quote: item.quote?.trim() || null,
      note: verified
        ? item.note.trim() || 'Quote verified in client message'
        : 'Unverified quote — downgraded to Unclear. Review and pick a label before approving.',
      verified,
      status: 'pending',
    };
  });
}

/**
 * Returns true if the approved item can update the brief and create a new version.
 * "Unclear" can never change the brief; "Already agreed" and "Question" are logged only.
 */
export function canCreateVersionFromScopeChange(item: ScopeChangeItem): boolean {
  return (
    (item.label === 'new' || item.label === 'changed' || item.label === 'removed') &&
    item.field !== null
  );
}

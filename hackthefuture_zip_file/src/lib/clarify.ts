import type { FieldKey, Point, SessionConflict } from '../shared/types.ts';

export type ClarifyKind = 'style' | 'date' | 'simple' | 'conflict';

export interface ClarifyOption {
  letter: string;
  label: string;
  value: string;
  description?: string;
  isOther?: boolean;
  cardVariant?: 'minimal' | 'bold' | 'corporate';
}

export interface ClarifySpec {
  kind: ClarifyKind;
  field: FieldKey;
  matchedQuote: string | null;
  options: ClarifyOption[];
  isConflict: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const STYLE_TRIGGER_WORDS = [
  'clean',
  'modern',
  'attractive',
  'professional',
  'minimal',
  'stylish',
  'elegant',
] as const;

export const DEADLINE_TRIGGER_WORDS = [
  'asap',
  'soon',
  'quickly',
  'urgent',
] as const;

const STYLE_OPTIONS: ClarifyOption[] = [
  {
    letter: 'A',
    label: 'Minimal',
    value: 'Minimal',
    description: 'White, spacious, calm typography',
    cardVariant: 'minimal',
  },
  {
    letter: 'B',
    label: 'Bold',
    value: 'Bold',
    description: 'Vivid accents, large headings',
    cardVariant: 'bold',
  },
  {
    letter: 'C',
    label: 'Corporate',
    value: 'Corporate',
    description: 'Blue-grey palette, structured layout',
    cardVariant: 'corporate',
  },
];

const SIMPLE_OPTIONS: ClarifyOption[] = [
  { letter: 'A', label: 'Fewer pages', value: 'Fewer pages' },
  { letter: 'B', label: 'Fewer features', value: 'Fewer features' },
  { letter: 'C', label: 'Plain design', value: 'Plain design' },
  { letter: 'D', label: 'Other', value: 'Other', isOther: true },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function matchesWholeWord(quote: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(quote);
}

/**
 * Formats an HTML date input value ("YYYY-MM-DD") as "15 January 2027".
 * Avoids timezone drift by parsing numeric parts directly.
 */
export function formatDateChoice(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);

  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }

  // Validate calendar day (e.g. reject 2027-02-30)
  const check = new Date(Date.UTC(year, monthIndex, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== monthIndex ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return `${day} ${MONTH_NAMES[monthIndex]} ${year}`;
}

/**
 * Returns the clarification options for a given field by inspecting ONLY the
 * client's quoted text and structured conflicts (never the AI's own words).
 *
 * Priority:
 * 1. Conflict on this field -> ONLY conflict options (even if resolved, caller
 *    may still inspect `chosenByClient` to show Undo).
 * 2. Quote contains "simple" -> Fewer pages, Fewer features, Plain design, Other.
 * 3. Style field quote contains style trigger word -> Minimal, Bold, Corporate.
 * 4. Timeline field quote contains deadline trigger word -> date input.
 * 5. Otherwise -> null (normal question).
 */
export function getClarifyOptionsForField(
  field: FieldKey,
  points: readonly Point[],
  conflicts: readonly SessionConflict[] = [],
): ClarifySpec | null {
  // 1. Conflicts always take priority over date/style/simple options.
  const fieldConflicts = conflicts.filter((c) => c.field === field && c.quotes.length > 0);
  if (fieldConflicts.length > 0) {
    const uniqueQuotes: string[] = [];
    const seen = new Set<string>();
    for (const conflict of fieldConflicts) {
      for (const quote of conflict.quotes) {
        const trimmed = quote.trim();
        const key = trimmed.toLowerCase();
        if (trimmed && !seen.has(key)) {
          seen.add(key);
          uniqueQuotes.push(trimmed);
        }
      }
    }

    if (uniqueQuotes.length >= 2) {
      return {
        kind: 'conflict',
        field,
        matchedQuote: uniqueQuotes.join(' vs '),
        isConflict: true,
        options: uniqueQuotes.map((quote, idx) => ({
          letter: OPTION_LETTERS[idx] ?? String(idx + 1),
          label: quote,
          value: quote,
        })),
      };
    }
  }

  // Only inspect the client's actual quotes for this field (never AI notes/values).
  const quotes = points
    .filter((p) => p.field === field && typeof p.quote === 'string' && p.quote.trim().length > 0)
    .map((p) => p.quote!.trim());

  if (quotes.length === 0) {
    return null;
  }

  // 2. "simple" on whichever field's quote contains it.
  const simpleQuote = quotes.find((q) => matchesWholeWord(q, 'simple'));
  if (simpleQuote) {
    return {
      kind: 'simple',
      field,
      matchedQuote: simpleQuote,
      isConflict: false,
      options: SIMPLE_OPTIONS,
    };
  }

  // 3. Style trigger words on the style field's quote.
  if (field === 'style') {
    const styleQuote = quotes.find((q) =>
      STYLE_TRIGGER_WORDS.some((word) => matchesWholeWord(q, word)),
    );
    if (styleQuote) {
      return {
        kind: 'style',
        field,
        matchedQuote: styleQuote,
        isConflict: false,
        options: STYLE_OPTIONS,
      };
    }
  }

  // 4. Deadline trigger words on the timeline field's quote.
  if (field === 'timeline') {
    const deadlineQuote = quotes.find((q) =>
      DEADLINE_TRIGGER_WORDS.some((word) => matchesWholeWord(q, word)),
    );
    if (deadlineQuote) {
      return {
        kind: 'date',
        field,
        matchedQuote: deadlineQuote,
        isConflict: false,
        options: [],
      };
    }
  }

  return null;
}

/**
 * Returns the client-chosen point for a field if one is currently confirmed via
 * "Confirm client choice" (so Undo remains available even after reloading a draft).
 */
export function getClientChoiceForField(
  field: FieldKey,
  points: readonly Point[],
): Point | null {
  return points.find((p) => p.field === field && p.chosenByClient === true) ?? null;
}

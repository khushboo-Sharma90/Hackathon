export type PrescanCategory = 'vague' | 'date' | 'budget' | 'count';

export interface PrescanMatch {
  category: PrescanCategory;
  text: string;
  normalized: string;
  span: [number, number];
}

export interface PrescanOptions {
  vagueWords?: readonly string[];
}

export interface PrescanResult {
  vagueWords: PrescanMatch[];
  dates: PrescanMatch[];
  budgets: PrescanMatch[];
  counts: PrescanMatch[];
  all: PrescanMatch[];
}

/**
 * Editable default list of vague/subjective words that should be clarified
 * before work begins.
 */
export const DEFAULT_VAGUE_WORDS: readonly string[] = [
  'modern',
  'quickly',
  'quick',
  'asap',
  'soon',
  'urgent',
  'urgently',
  'fast',
  'simple',
  'nice',
  'clean',
  'professional',
  'cheap',
  'affordable',
  'budget-friendly',
  'some',
  'few',
  'several',
  'maybe',
  'probably',
  'around',
  'approximately',
  'approx',
  'tbd',
  'tba',
  'later',
  'flexible',
  'good',
  'great',
  'amazing',
  'awesome',
  'minimal',
  'sleek',
  'fresh',
  'user-friendly',
  'scalable',
  'robust',
  'similar',
  'etc',
];

const PLACEHOLDER_PATTERN = /\[(?:EMAIL|PHONE|LINK|KEY)_\d+\]/g;

const MONTH_NAME =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const DATE_PATTERNS: readonly RegExp[] = [
  /\b\d{4}-\d{1,2}-\d{1,2}\b/g,
  /\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/g,
  /\b\d{1,2}-\d{1,2}-\d{2,4}\b/g,
  new RegExp(
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_NAME}(?:\\s+\\d{2,4})?\\b`,
    'gi',
  ),
  new RegExp(`\\b${MONTH_NAME}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{2,4})?\\b`, 'gi'),
  /\b(?:today|tomorrow|eow|eom|end\s+of\s+(?:the\s+)?(?:day|week|month|year)|next\s+(?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi,
  /\b(?:(?:in|within|over|next)\s+)?\d+\s+(?:hours?|hrs?|days?|weeks?|months?|years?)\b/gi,
];

const BUDGET_PATTERNS: readonly RegExp[] = [
  /(?:₹|rs\.?\s*|inr\s*)\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k|lakhs?|lacs?|crores?|cr))?(?![A-Za-z])/gi,
  /(?:\$|usd\s*|€|eur\s*|£|gbp\s*)\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k|m|million|thousand))?(?![A-Za-z])/gi,
  /\b\d+(?:,\d+)*(?:\.\d+)?\s*(?:inr|usd|rupees?|lakhs?|lacs?|crores?|rs\.?)\b/gi,
  /\b\d+(?:\.\d+)?\s*k\b(?!\s*(?:m|g|b|px|hz|w|v))/gi,
];

const COUNT_NUMBER =
  '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)';

const COUNT_NOUN =
  '(?:landing\\s+pages?|pages?|screens?|sections?|features?|forms?|tabs?|modules?|templates?|revisions?|rounds?|products?|items?|users?|roles?|languages?|emails?|posts?|blogs?|banners?|logos?|images?|photos?|videos?|endpoints?|apis?|integrations?|views?|dashboards?)';

const COUNT_PATTERN = new RegExp(`\\b${COUNT_NUMBER}\\s+${COUNT_NOUN}\\b`, 'gi');

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function findExcludedSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  const regex = new RegExp(PLACEHOLDER_PATTERN.source, PLACEHOLDER_PATTERN.flags);
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    spans.push([match.index, match.index + match[0].length]);
    match = regex.exec(text);
  }
  return spans;
}

function overlapsRange(
  start: number,
  end: number,
  ranges: ReadonlyArray<[number, number]>,
): boolean {
  return ranges.some(([rStart, rEnd]) => start < rEnd && end > rStart);
}

function collectMatches(
  text: string,
  patterns: readonly RegExp[],
  category: PrescanCategory,
  excludedSpans: ReadonlyArray<[number, number]>,
): PrescanMatch[] {
  const raw: PrescanMatch[] = [];

  for (const pattern of patterns) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null = regex.exec(text);
    while (match !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (end > start && !overlapsRange(start, end, excludedSpans)) {
        raw.push({
          category,
          text: match[0],
          normalized: normalizeWhitespace(match[0]),
          span: [start, end],
        });
      }
      if (match[0].length === 0) {
        regex.lastIndex += 1;
      }
      match = regex.exec(text);
    }
  }

  // Deduplicate overlapping matches within the same category, preferring longer spans.
  raw.sort((a, b) => {
    const lenDiff = b.span[1] - b.span[0] - (a.span[1] - a.span[0]);
    if (lenDiff !== 0) return lenDiff;
    return a.span[0] - b.span[0];
  });

  const accepted: PrescanMatch[] = [];
  const used: Array<[number, number]> = [];
  for (const item of raw) {
    if (!overlapsRange(item.span[0], item.span[1], used)) {
      accepted.push(item);
      used.push(item.span);
    }
  }

  return accepted.sort((a, b) => a.span[0] - b.span[0]);
}

function buildVagueWordPattern(words: readonly string[]): RegExp | null {
  const cleaned = words
    .map((word) => word.trim())
    .filter((word) => word.length > 0)
    .sort((a, b) => b.length - a.length);

  if (cleaned.length === 0) {
    return null;
  }

  const alternation = cleaned.map(escapeRegex).join('|');
  return new RegExp(`(?<![A-Za-z0-9-])(?:${alternation})(?![A-Za-z0-9-])`, 'gi');
}

/**
 * Runs fast, deterministic local rules over a message (original or masked)
 * to flag vague words, dates/durations, budgets, and scope counts.
 * Masking placeholders such as [EMAIL_1] are ignored.
 */
export function prescanText(
  text: string,
  options: PrescanOptions = {},
): PrescanResult {
  const excludedSpans = findExcludedSpans(text);
  const vagueList = options.vagueWords ?? DEFAULT_VAGUE_WORDS;
  const vaguePattern = buildVagueWordPattern(vagueList);

  const vagueWords = vaguePattern
    ? collectMatches(text, [vaguePattern], 'vague', excludedSpans)
    : [];
  const dates = collectMatches(text, DATE_PATTERNS, 'date', excludedSpans);
  const budgets = collectMatches(text, BUDGET_PATTERNS, 'budget', excludedSpans);
  const counts = collectMatches(text, [COUNT_PATTERN], 'count', excludedSpans);

  const all = [...vagueWords, ...dates, ...budgets, ...counts].sort(
    (a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1],
  );

  return {
    vagueWords,
    dates,
    budgets,
    counts,
    all,
  };
}

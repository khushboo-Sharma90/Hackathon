import type { FieldKey, Point } from '../shared/types.ts';
import { mapMaskedSpanToOriginal, type OffsetSegment } from './mask.ts';
import { prescanText, type PrescanMatch } from './prescan.ts';

export type ConflictKind = 'date' | 'count';

export interface Conflict {
  field: FieldKey;
  kind: ConflictKind;
  label: string;
  quotes: string[];
  spans: Array<[number, number] | null>;
  message: string;
}

export interface ConflictResult {
  conflicts: Conflict[];
  points: Point[];
}

const MONTH_NUMBER: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WORD_TO_NUMBER: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
};

const PAGE_NOUNS = new Set(['page', 'landing page', 'screen', 'section', 'view', 'dashboard']);

function canonicalizeCalendarDate(raw: string): string | null {
  const lower = raw.toLowerCase().trim();

  // ISO: YYYY-MM-DD
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(lower);
  if (iso) {
    return `date:${iso[1]}-${iso[2]!.padStart(2, '0')}-${iso[3]!.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})$/.exec(lower);
  if (dmy) {
    const year = dmy[3]!.length === 2 ? `20${dmy[3]}` : dmy[3]!;
    return `date:${year}-${dmy[2]!.padStart(2, '0')}-${dmy[1]!.padStart(2, '0')}`;
  }

  // "15 January [2027]" or "15th of Jan 2027"
  const dayFirst =
    /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)(?:\s+(\d{2,4}))?$/.exec(lower);
  if (dayFirst) {
    const month = MONTH_NUMBER[dayFirst[2]!];
    if (month !== undefined) {
      const day = dayFirst[1]!.padStart(2, '0');
      const year = dayFirst[3]
        ? dayFirst[3].length === 2
          ? `20${dayFirst[3]}`
          : dayFirst[3]
        : 'any';
      return `md:${year}-${String(month).padStart(2, '0')}-${day}`;
    }
  }

  // "January 15[, 2027]"
  const monthFirst =
    /^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{2,4}))?$/.exec(lower);
  if (monthFirst) {
    const month = MONTH_NUMBER[monthFirst[1]!];
    if (month !== undefined) {
      const day = monthFirst[2]!.padStart(2, '0');
      const year = monthFirst[3]
        ? monthFirst[3].length === 2
          ? `20${monthFirst[3]}`
          : monthFirst[3]
        : 'any';
      return `md:${year}-${String(month).padStart(2, '0')}-${day}`;
    }
  }

  return null;
}

function canonicalizeDuration(raw: string): { unit: string; value: number } | null {
  const lower = raw.toLowerCase().trim();
  const match = /^(?:(?:in|within|over|next)\s+)?(\d+)\s+(hour|hr|day|week|month|year)s?$/.exec(
    lower,
  );
  if (!match) return null;
  const rawUnit = match[2]!;
  const unit = rawUnit === 'hr' ? 'hour' : rawUnit;
  return { unit, value: Number(match[1]) };
}

function parseCountMatch(raw: string): { noun: string; value: number } | null {
  const lower = raw.toLowerCase().trim().replace(/\s+/g, ' ');
  const match = /^([a-z0-9]+)\s+(.+)$/.exec(lower);
  if (!match) return null;

  const numToken = match[1]!;
  const value = /^\d+$/.test(numToken) ? Number(numToken) : WORD_TO_NUMBER[numToken];
  if (value === undefined || Number.isNaN(value)) return null;

  const rawNoun = match[2]!;
  const noun = rawNoun.endsWith('s') ? rawNoun.slice(0, -1) : rawNoun;
  return { noun, value };
}

function formatQuoteList(quotes: readonly string[]): string {
  return quotes.map((q) => `"${q}"`).join(' vs ');
}

function findDateConflicts(
  dates: readonly PrescanMatch[],
  offsetMap: readonly OffsetSegment[],
): Conflict[] {
  const conflicts: Conflict[] = [];

  // Calendar date conflicts (ignore duplicates that normalize to the same day)
  const calendarByKey = new Map<string, PrescanMatch>();
  for (const item of dates) {
    const key = canonicalizeCalendarDate(item.text);
    if (key && !calendarByKey.has(key)) {
      // Collapse "md:any-01-15" with "date:2027-01-15" if month-day matches
      const monthDay = key.slice(-5);
      const existingSameDay = [...calendarByKey.keys()].some(
        (existing) => existing.endsWith(monthDay) && existing !== key && (existing.startsWith('md:any') || key.startsWith('md:any')),
      );
      if (!existingSameDay) {
        calendarByKey.set(key, item);
      }
    }
  }

  if (calendarByKey.size >= 2) {
    const items = [...calendarByKey.values()];
    const quotes = items.map((m) => m.text);
    const spans = items.map((m) => mapMaskedSpanToOriginal(offsetMap, m.span[0], m.span[1]));
    conflicts.push({
      field: 'timeline',
      kind: 'date',
      label: 'launch date',
      quotes,
      spans,
      message: `Conflicting dates found: ${formatQuoteList(quotes)}.`,
    });
  }

  // Duration conflicts (same unit, different counts, e.g. "2 weeks" vs "4 weeks")
  const durationsByUnit = new Map<string, Map<number, PrescanMatch>>();
  for (const item of dates) {
    const parsed = canonicalizeDuration(item.text);
    if (!parsed) continue;
    let unitMap = durationsByUnit.get(parsed.unit);
    if (!unitMap) {
      unitMap = new Map<number, PrescanMatch>();
      durationsByUnit.set(parsed.unit, unitMap);
    }
    if (!unitMap.has(parsed.value)) {
      unitMap.set(parsed.value, item);
    }
  }

  for (const [unit, valueMap] of durationsByUnit.entries()) {
    if (valueMap.size >= 2) {
      const items = [...valueMap.values()];
      const quotes = items.map((m) => m.text);
      const spans = items.map((m) => mapMaskedSpanToOriginal(offsetMap, m.span[0], m.span[1]));
      conflicts.push({
        field: 'timeline',
        kind: 'date',
        label: `${unit} timeline`,
        quotes,
        spans,
        message: `Conflicting timelines found: ${formatQuoteList(quotes)}.`,
      });
    }
  }

  return conflicts;
}

function findCountConflicts(
  counts: readonly PrescanMatch[],
  offsetMap: readonly OffsetSegment[],
): Conflict[] {
  const conflicts: Conflict[] = [];
  const byNoun = new Map<string, Map<number, PrescanMatch>>();

  for (const item of counts) {
    const parsed = parseCountMatch(item.text);
    if (!parsed) continue;
    let valueMap = byNoun.get(parsed.noun);
    if (!valueMap) {
      valueMap = new Map<number, PrescanMatch>();
      byNoun.set(parsed.noun, valueMap);
    }
    if (!valueMap.has(parsed.value)) {
      valueMap.set(parsed.value, item);
    }
  }

  for (const [noun, valueMap] of byNoun.entries()) {
    if (valueMap.size >= 2) {
      const items = [...valueMap.values()];
      const quotes = items.map((m) => m.text);
      const spans = items.map((m) => mapMaskedSpanToOriginal(offsetMap, m.span[0], m.span[1]));
      const field: FieldKey = PAGE_NOUNS.has(noun) ? 'pages' : 'deliverables';
      conflicts.push({
        field,
        kind: 'count',
        label: noun,
        quotes,
        spans,
        message: `Conflicting ${noun} counts found: ${formatQuoteList(quotes)}.`,
      });
    }
  }

  return conflicts;
}

/**
 * Flags conflicting launch dates/timelines or page/item counts in a single message.
 * Any conflicted field is downgraded to `unclear` with both quotes noted (never
 * overwriting points edited by the user).
 */
export function detectConflicts(
  maskedText: string,
  offsetMap: readonly OffsetSegment[],
  points: readonly Point[],
): ConflictResult {
  const scanned = prescanText(maskedText);
  const conflicts = [
    ...findDateConflicts(scanned.dates, offsetMap),
    ...findCountConflicts(scanned.counts, offsetMap),
  ];

  if (conflicts.length === 0) {
    return { conflicts: [], points: [...points] };
  }

  const byField = new Map<FieldKey, Conflict[]>();
  for (const conflict of conflicts) {
    const list = byField.get(conflict.field) ?? [];
    list.push(conflict);
    byField.set(conflict.field, list);
  }

  const updatedPoints: Point[] = points.map((point) => {
    const fieldConflicts = byField.get(point.field);
    if (!fieldConflicts || point.editedByUser) {
      return point;
    }

    const firstConflict = fieldConflicts[0]!;
    const combinedMessage = fieldConflicts.map((c) => c.message).join(' ');

    return {
      ...point,
      status: 'unclear',
      value: null,
      quote: point.quote ?? firstConflict.quotes[0] ?? null,
      span: point.span ?? firstConflict.spans[0] ?? null,
      verified: point.quote !== null ? point.verified : true,
      note: point.note.includes('Conflicting')
        ? point.note
        : combinedMessage,
    };
  });

  // Ensure every conflicted field appears at least once even if points omitted it
  for (const [field, fieldConflicts] of byField.entries()) {
    if (!updatedPoints.some((p) => p.field === field)) {
      const firstConflict = fieldConflicts[0]!;
      updatedPoints.push({
        field,
        status: 'unclear',
        value: null,
        quote: firstConflict.quotes[0] ?? null,
        span: firstConflict.spans[0] ?? null,
        verified: true,
        note: fieldConflicts.map((c) => c.message).join(' '),
        editedByUser: false,
      });
    }
  }

  return {
    conflicts,
    points: updatedPoints,
  };
}

import {
  FIELD_KEYS,
  type AiAnalysis,
  type AiPoint,
  type Analysis,
  type FieldKey,
  type Point,
  type Question,
} from '../shared/types.ts';
import { mapMaskedSpanToOriginal, type OffsetSegment } from './mask.ts';

export const UNVERIFIED_LABEL = 'Unclear (unverified)';

export interface NormalizedText {
  text: string;
  /** Maps each char index in `text` to its start index in the original string. */
  startMap: number[];
  /** Maps each char index in `text` to its exclusive end index in the original string. */
  endMap: number[];
}

const SINGLE_QUOTE_CHARS = new Set(['\u2018', '\u2019', '\u201A', '\u201B', '\u2032']);
const DOUBLE_QUOTE_CHARS = new Set(['\u201C', '\u201D', '\u201E', '\u201F', '\u2033']);

const MONTH_ALIASES: Record<string, string> = {
  jan: 'jan',
  january: 'jan',
  feb: 'feb',
  february: 'feb',
  mar: 'mar',
  march: 'mar',
  apr: 'apr',
  april: 'apr',
  may: 'may',
  jun: 'jun',
  june: 'jun',
  jul: 'jul',
  july: 'jul',
  aug: 'aug',
  august: 'aug',
  sep: 'sep',
  sept: 'sep',
  september: 'sep',
  oct: 'oct',
  october: 'oct',
  nov: 'nov',
  november: 'nov',
  dec: 'dec',
  december: 'dec',
};

const WORD_NUMBERS: Record<string, string> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  fifteen: '15',
  twenty: '20',
};

function normalizeChar(ch: string, lowercase: boolean): string {
  if (SINGLE_QUOTE_CHARS.has(ch)) return "'";
  if (DOUBLE_QUOTE_CHARS.has(ch)) return '"';
  if (/\s/.test(ch)) return ' ';
  return lowercase ? ch.toLowerCase() : ch;
}

/**
 * Normalises whitespace (collapsing runs and trimming edges) and curly quotation marks
 * while preserving a character-level map back to the input string offsets.
 */
export function normalizeWithOffsets(
  input: string,
  lowercase = false,
): NormalizedText {
  const chars: string[] = [];
  const startMap: number[] = [];
  const endMap: number[] = [];

  let inWhitespace = false;

  for (let i = 0; i < input.length; i += 1) {
    const raw = input[i]!;
    const mapped = normalizeChar(raw, lowercase);

    if (mapped === ' ') {
      if (chars.length === 0) {
        // Trim leading whitespace
        continue;
      }
      if (!inWhitespace) {
        chars.push(' ');
        startMap.push(i);
        endMap.push(i + 1);
        inWhitespace = true;
      } else {
        // Extend the previous single space's end offset to cover collapsed whitespace
        endMap[endMap.length - 1] = i + 1;
      }
    } else {
      // Handle rare unicode characters whose lowercasing expands length safely
      for (let j = 0; j < mapped.length; j += 1) {
        chars.push(mapped[j]!);
        startMap.push(i);
        endMap.push(i + 1);
      }
      inWhitespace = false;
    }
  }

  // Trim trailing space
  if (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    startMap.pop();
    endMap.pop();
  }

  return {
    text: chars.join(''),
    startMap,
    endMap,
  };
}

/**
 * Searches for `quote` inside `maskedText` after normalising spacing and quotes.
 * Tries exact casing first, then case-insensitive. Returns the half-open span in
 * `maskedText`, or null if the quote is not found.
 */
export function findQuoteInMaskedText(
  maskedText: string,
  quote: string,
): [number, number] | null {
  const exactNeedle = normalizeWithOffsets(quote, false).text;
  if (exactNeedle.length === 0) {
    return null;
  }

  const exactHaystack = normalizeWithOffsets(maskedText, false);
  let idx = exactHaystack.text.indexOf(exactNeedle);
  if (idx !== -1) {
    const start = exactHaystack.startMap[idx];
    const end = exactHaystack.endMap[idx + exactNeedle.length - 1];
    if (start !== undefined && end !== undefined) {
      return [start, end];
    }
  }

  const lowerNeedle = normalizeWithOffsets(quote, true).text;
  const lowerHaystack = normalizeWithOffsets(maskedText, true);
  idx = lowerHaystack.text.indexOf(lowerNeedle);
  if (idx !== -1) {
    const start = lowerHaystack.startMap[idx];
    const end = lowerHaystack.endMap[idx + lowerNeedle.length - 1];
    if (start !== undefined && end !== undefined) {
      return [start, end];
    }
  }

  return null;
}

function normalizeNumberToken(token: string): string {
  return token.replace(/,/g, '').replace(/\.0+$/, '');
}

function extractNumericTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  const lowered = text.toLowerCase();

  const digitPattern = /\d+(?:,\d+)*(?:\.\d+)?/g;
  let match: RegExpExecArray | null = digitPattern.exec(lowered);
  while (match !== null) {
    tokens.add(normalizeNumberToken(match[0]));
    match = digitPattern.exec(lowered);
  }

  // Only treat small number words as numeric tokens when checking support
  const wordPattern =
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b/g;
  match = wordPattern.exec(lowered);
  while (match !== null) {
    const mapped = WORD_NUMBERS[match[0]];
    if (mapped) {
      tokens.add(mapped);
    }
    match = wordPattern.exec(lowered);
  }

  return tokens;
}

function extractMonthTokens(text: string): Set<string> {
  const months = new Set<string>();
  const lowered = text.toLowerCase();
  const monthPattern =
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/g;
  let match: RegExpExecArray | null = monthPattern.exec(lowered);
  while (match !== null) {
    const canonical = MONTH_ALIASES[match[0]];
    if (canonical) {
      months.add(canonical);
    }
    match = monthPattern.exec(lowered);
  }
  return months;
}

/**
 * Checks whether every number, amount, and month/date token in a confirmed `value`
 * appears in the supporting `quote`.
 */
export function isValueSupportedByQuote(value: string, quote: string): boolean {
  const trimmedValue = value.trim();
  if (trimmedValue.length === 0) {
    return false;
  }

  const valueNumbers = extractNumericTokens(trimmedValue);
  const quoteNumbers = extractNumericTokens(quote);
  for (const num of valueNumbers) {
    if (!quoteNumbers.has(num)) {
      return false;
    }
  }

  const valueMonths = extractMonthTokens(trimmedValue);
  const quoteMonths = extractMonthTokens(quote);
  for (const month of valueMonths) {
    if (!quoteMonths.has(month)) {
      return false;
    }
  }

  // Check currency markers like lakh/crore if claimed in value
  const valueLower = trimmedValue.toLowerCase();
  const quoteLower = quote.toLowerCase();
  if (/\b(?:lakh|lakhs|lac|lacs)\b/.test(valueLower) && !/\b(?:lakh|lakhs|lac|lacs)\b/.test(quoteLower)) {
    return false;
  }
  if (/\b(?:crore|crores|cr)\b/.test(valueLower) && !/\b(?:crore|crores|cr)\b/.test(quoteLower)) {
    return false;
  }

  return true;
}

function unverifiedPoint(point: AiPoint, reason: string): Point {
  return {
    field: point.field,
    status: 'unclear',
    value: null,
    quote: point.quote,
    note: `${UNVERIFIED_LABEL} — ${reason}`,
    verified: false,
    span: null,
    editedByUser: false,
  };
}

function missingPoint(field: FieldKey, note: string): Point {
  return {
    field,
    status: 'missing',
    value: null,
    quote: null,
    note: note.trim().length > 0 ? note : 'Not mentioned',
    verified: false,
    span: null,
    editedByUser: false,
  };
}

function filterOpenQuestions(
  questions: readonly Question[],
  points: readonly Point[],
): Question[] {
  const openFields = new Set<FieldKey>();
  for (const field of FIELD_KEYS) {
    const fieldPoints = points.filter((p) => p.field === field);
    if (fieldPoints.length === 0 || fieldPoints.some((p) => p.status !== 'confirmed')) {
      openFields.add(field);
    }
  }

  return [...questions]
    .filter((q) => openFields.has(q.field) && q.text.trim().length > 0)
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 5);
}

/**
 * Deterministic grounding gate (PROJECT.md FR-5).
 * Runs in exact order:
 * 1. Normalise spacing & quotes with offset map.
 * 2. Downgrade confirmed/unclear points whose quote is not found to "Unclear (unverified)" with value = null.
 * 3. Enforce missing points have value = null and quote = null.
 * 4. Ensure confirmed values have all numbers/dates/amounts supported by their quote.
 * 5. Add any omitted field as missing.
 * 6. ("To be confirmed" locking is applied when rendering the brief in brief.ts.)
 * 7. Map each verified quote span back to the original browser-only text.
 */
export function verifyAnalysis(
  aiAnalysis: AiAnalysis,
  maskedText: string,
  offsetMap: readonly OffsetSegment[],
): Analysis {
  const verifiedPoints: Point[] = [];
  const seenFields = new Set<FieldKey>();

  for (const rawPoint of aiAnalysis.points) {
    seenFields.add(rawPoint.field);

    // Step 3: missing points always have value = null and quote = null
    if (rawPoint.status === 'missing') {
      verifiedPoints.push(missingPoint(rawPoint.field, rawPoint.note));
      continue;
    }

    // Step 1 & 2: quote must exist in masked text
    const quoteText = rawPoint.quote?.trim() ?? '';
    if (quoteText.length === 0) {
      verifiedPoints.push(unverifiedPoint(rawPoint, 'No quote provided.'));
      continue;
    }

    const maskedSpan = findQuoteInMaskedText(maskedText, quoteText);
    if (!maskedSpan) {
      verifiedPoints.push(unverifiedPoint(rawPoint, 'Quote not found in message.'));
      continue;
    }

    // Step 7: map verified quote back to the original text
    const originalSpan = mapMaskedSpanToOriginal(
      offsetMap,
      maskedSpan[0],
      maskedSpan[1],
    );

    if (rawPoint.status === 'unclear') {
      verifiedPoints.push({
        field: rawPoint.field,
        status: 'unclear',
        value: null,
        quote: maskedText.slice(maskedSpan[0], maskedSpan[1]),
        note: rawPoint.note.trim().length > 0 ? rawPoint.note : 'Mentioned but unclear',
        verified: true,
        span: originalSpan,
        editedByUser: false,
      });
      continue;
    }

    // Step 4: confirmed value must be supported by its quote
    const matchedQuote = maskedText.slice(maskedSpan[0], maskedSpan[1]);
    const confirmedValue = rawPoint.value?.trim() ?? '';
    if (!isValueSupportedByQuote(confirmedValue, matchedQuote)) {
      verifiedPoints.push({
        field: rawPoint.field,
        status: 'unclear',
        value: null,
        quote: matchedQuote,
        note: `${UNVERIFIED_LABEL} — Value not fully supported by the quote.`,
        verified: false,
        span: originalSpan,
        editedByUser: false,
      });
      continue;
    }

    verifiedPoints.push({
      field: rawPoint.field,
      status: 'confirmed',
      value: confirmedValue,
      quote: matchedQuote,
      note: rawPoint.note.trim().length > 0 ? rawPoint.note : 'Stated clearly',
      verified: true,
      span: originalSpan,
      editedByUser: false,
    });
  }

  // Step 5: add any missing fields not returned by the AI
  for (const field of FIELD_KEYS) {
    if (!seenFields.has(field)) {
      verifiedPoints.push(missingPoint(field, 'Not mentioned'));
    }
  }

  const questions = filterOpenQuestions(aiAnalysis.questions, verifiedPoints);

  return {
    projectTitle: aiAnalysis.projectTitle.trim() || 'Project Brief',
    points: verifiedPoints,
    questions,
  };
}

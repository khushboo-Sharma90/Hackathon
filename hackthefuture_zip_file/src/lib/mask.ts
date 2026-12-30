export type MaskKind = 'email' | 'phone' | 'link' | 'key';

export interface MaskEntry {
  placeholder: string;
  kind: MaskKind;
  original: string;
  originalStart: number;
  originalEnd: number;
  maskedStart: number;
  maskedEnd: number;
}

export interface OffsetSegment {
  maskedStart: number;
  maskedEnd: number;
  originalStart: number;
  originalEnd: number;
  isPlaceholder: boolean;
}

export interface MaskResult {
  maskedText: string;
  entries: MaskEntry[];
  offsetMap: OffsetSegment[];
  counts: Record<MaskKind, number>;
}

interface Candidate {
  kind: MaskKind;
  start: number;
  end: number;
  value: string;
}

const KIND_PRIORITY: Record<MaskKind, number> = {
  email: 1,
  link: 2,
  key: 3,
  phone: 4,
};

const PLACEHOLDER_PREFIX: Record<MaskKind, string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  link: 'LINK',
  key: 'KEY',
};

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

const LINK_PATTERN =
  /\b(?:https?:\/\/[^\s<>"')\]]+|www\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?:\/[^\s<>"')\]]*)?)/gi;

const KNOWN_KEY_PATTERNS: readonly RegExp[] = [
  /(?<![A-Za-z0-9])(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{16,}|AKIA[0-9A-Z]{16}|(?:pk|rk)_(?:live|test)_[A-Za-z0-9]{16,})(?![A-Za-z0-9])/g,
];

const LABELED_KEY_PATTERN =
  /\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|bearer)\s*(?:[:=]\s*|\s+)["']?([A-Za-z0-9._+/=-]{16,})["']?/gi;

const PHONE_CANDIDATE_PATTERN =
  /(?:\+91[\s.-]?|0091[\s.-]?|0)?[6-9]\d{4}[\s.-]?\d{5}\b|\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d{2,5}(?:[\s.-]?\d{2,5}){1,3}\b|(?:\(\d{3}\)[\s.-]?|\b\d{3}[-.])\d{3}[-.]\d{4}\b/g;

const DATE_SHAPE_PATTERN =
  /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})$/;

const CURRENCY_PREFIX_PATTERN = /(?:₹|rs\.?|inr|\$|usd|€|eur|£|gbp)\s*$/i;

const CURRENCY_SUFFIX_PATTERN =
  /^\s*(?:rs\.?|inr|usd|rupees?|lakhs?|lacs?|crores?|k\b|\/-)/i;

function trimTrailingPunctuation(text: string, start: number, end: number): number {
  let trimmedEnd = end;
  while (trimmedEnd > start) {
    const ch = text[trimmedEnd - 1];
    if (ch && '.,;:!?'.includes(ch)) {
      trimmedEnd -= 1;
    } else {
      break;
    }
  }
  return trimmedEnd;
}

function countDigits(value: string): number {
  let total = 0;
  for (const ch of value) {
    if (ch >= '0' && ch <= '9') {
      total += 1;
    }
  }
  return total;
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[A-Za-z0-9]/.test(ch);
}

function collectRegexCandidates(
  text: string,
  pattern: RegExp,
  kind: MaskKind,
  out: Candidate[],
  captureGroup?: number,
): void {
  const regex = new RegExp(pattern.source, pattern.flags);
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    let start = match.index;
    let raw = match[0];

    if (captureGroup !== undefined) {
      const captured = match[captureGroup];
      if (!captured) {
        match = regex.exec(text);
        continue;
      }
      const groupOffset = match[0].indexOf(captured);
      if (groupOffset === -1) {
        match = regex.exec(text);
        continue;
      }
      start = match.index + groupOffset;
      raw = captured;
    }

    let end = start + raw.length;
    if (kind === 'link') {
      end = trimTrailingPunctuation(text, start, end);
    }

    if (end > start) {
      out.push({ kind, start, end, value: text.slice(start, end) });
    }

    if (match[0].length === 0) {
      regex.lastIndex += 1;
    }
    match = regex.exec(text);
  }
}

function collectPhoneCandidates(text: string, out: Candidate[]): void {
  const regex = new RegExp(PHONE_CANDIDATE_PATTERN.source, PHONE_CANDIDATE_PATTERN.flags);
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    const start = match.index;
    const raw = match[0];
    const end = start + raw.length;

    const before = text.slice(Math.max(0, start - 12), start);
    const after = text.slice(end, Math.min(text.length, end + 12));
    const prevChar = text[start - 1];
    const nextChar = text[end];
    const digits = countDigits(raw);

    const attachedToWord = isWordChar(prevChar) || isWordChar(nextChar);
    const looksLikeDate = DATE_SHAPE_PATTERN.test(raw);
    const looksLikeBudget =
      CURRENCY_PREFIX_PATTERN.test(before) || CURRENCY_SUFFIX_PATTERN.test(after);
    const validLength = digits >= 8 && digits <= 15;

    if (!attachedToWord && !looksLikeDate && !looksLikeBudget && validLength) {
      out.push({ kind: 'phone', start, end, value: raw });
    }

    if (raw.length === 0) {
      regex.lastIndex += 1;
    }
    match = regex.exec(text);
  }
}

function selectNonOverlapping(candidates: Candidate[]): Candidate[] {
  const sorted = [...candidates].sort((a, b) => {
    const priorityDiff = KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind];
    if (priorityDiff !== 0) return priorityDiff;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - b.start - (a.end - a.start);
  });

  const accepted: Candidate[] = [];
  for (const candidate of sorted) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start,
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

/**
 * Masks emails, phone numbers (including Indian formats), URLs, and API-key-like strings
 * while leaving dates and budget amounts untouched.
 * Returns the masked text, replacement entries, and an offset map back to the original text.
 */
export function maskSensitiveData(text: string): MaskResult {
  const candidates: Candidate[] = [];

  collectRegexCandidates(text, EMAIL_PATTERN, 'email', candidates);
  collectRegexCandidates(text, LINK_PATTERN, 'link', candidates);
  for (const keyPattern of KNOWN_KEY_PATTERNS) {
    collectRegexCandidates(text, keyPattern, 'key', candidates);
  }
  collectRegexCandidates(text, LABELED_KEY_PATTERN, 'key', candidates, 1);
  collectPhoneCandidates(text, candidates);

  const selected = selectNonOverlapping(candidates);

  const counts: Record<MaskKind, number> = {
    email: 0,
    phone: 0,
    link: 0,
    key: 0,
  };
  const assignedPlaceholders = new Map<string, string>();
  const entries: MaskEntry[] = [];
  const offsetMap: OffsetSegment[] = [];

  let maskedText = '';
  let originalCursor = 0;

  for (const item of selected) {
    if (item.start > originalCursor) {
      const unchanged = text.slice(originalCursor, item.start);
      const maskedStart = maskedText.length;
      maskedText += unchanged;
      offsetMap.push({
        maskedStart,
        maskedEnd: maskedText.length,
        originalStart: originalCursor,
        originalEnd: item.start,
        isPlaceholder: false,
      });
    }

    const dedupeKey = `${item.kind}:${item.value}`;
    let placeholder = assignedPlaceholders.get(dedupeKey);
    if (!placeholder) {
      counts[item.kind] += 1;
      placeholder = `[${PLACEHOLDER_PREFIX[item.kind]}_${counts[item.kind]}]`;
      assignedPlaceholders.set(dedupeKey, placeholder);
    }

    const maskedStart = maskedText.length;
    maskedText += placeholder;
    const maskedEnd = maskedText.length;

    offsetMap.push({
      maskedStart,
      maskedEnd,
      originalStart: item.start,
      originalEnd: item.end,
      isPlaceholder: true,
    });

    entries.push({
      placeholder,
      kind: item.kind,
      original: item.value,
      originalStart: item.start,
      originalEnd: item.end,
      maskedStart,
      maskedEnd,
    });

    originalCursor = item.end;
  }

  if (originalCursor < text.length) {
    const tail = text.slice(originalCursor);
    const maskedStart = maskedText.length;
    maskedText += tail;
    offsetMap.push({
      maskedStart,
      maskedEnd: maskedText.length,
      originalStart: originalCursor,
      originalEnd: text.length,
      isPlaceholder: false,
    });
  }

  return {
    maskedText,
    entries,
    offsetMap,
    counts,
  };
}

/**
 * Maps a half-open span [maskedStart, maskedEnd) in maskedText back to
 * [originalStart, originalEnd) in the original browser-only text.
 */
export function mapMaskedSpanToOriginal(
  offsetMap: readonly OffsetSegment[],
  maskedStart: number,
  maskedEnd: number,
): [number, number] | null {
  if (maskedStart < 0 || maskedEnd < maskedStart) {
    return null;
  }

  if (offsetMap.length === 0) {
    return maskedStart === 0 && maskedEnd === 0 ? [0, 0] : null;
  }

  const lastSegment = offsetMap[offsetMap.length - 1];
  if (!lastSegment || maskedEnd > lastSegment.maskedEnd) {
    return null;
  }

  if (maskedStart === maskedEnd) {
    for (const seg of offsetMap) {
      if (maskedStart >= seg.maskedStart && maskedStart <= seg.maskedEnd) {
        if (seg.isPlaceholder) {
          return maskedStart === seg.maskedEnd
            ? [seg.originalEnd, seg.originalEnd]
            : [seg.originalStart, seg.originalStart];
        }
        const mapped = seg.originalStart + (maskedStart - seg.maskedStart);
        return [mapped, mapped];
      }
    }
    return null;
  }

  let originalStart: number | null = null;
  let originalEnd: number | null = null;

  for (const seg of offsetMap) {
    if (originalStart === null && maskedStart >= seg.maskedStart && maskedStart < seg.maskedEnd) {
      originalStart = seg.isPlaceholder
        ? seg.originalStart
        : seg.originalStart + (maskedStart - seg.maskedStart);
    }

    if (originalEnd === null && maskedEnd > seg.maskedStart && maskedEnd <= seg.maskedEnd) {
      originalEnd = seg.isPlaceholder
        ? seg.originalEnd
        : seg.originalStart + (maskedEnd - seg.maskedStart);
    }

    if (originalStart !== null && originalEnd !== null) {
      break;
    }
  }

  if (originalStart === null || originalEnd === null) {
    return null;
  }

  return [originalStart, originalEnd];
}

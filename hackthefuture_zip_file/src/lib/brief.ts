import {
  FIELD_KEYS,
  FIELD_LABELS,
  TO_BE_CONFIRMED,
  type Analysis,
  type FieldKey,
  type Point,
  type Question,
  type SessionConflict,
  type Status,
} from '../shared/types.ts';
import { getClarifyOptionsForField } from './clarify.ts';
import { mapMaskedSpanToOriginal, type OffsetSegment } from './mask.ts';
import { prescanText } from './prescan.ts';
import { calculateScore, getFieldStatus } from './score.ts';

export interface BriefField {
  key: FieldKey;
  label: string;
  status: Status;
  displayValue: string;
  editedByUser: boolean;
  chosenByClient: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  editedByUser: boolean;
}

export interface ProjectBrief {
  projectTitle: string;
  scoreLabel: string;
  fields: BriefField[];
  checklist: ChecklistItem[];
}

function getConfirmedValues(points: readonly Point[], field: FieldKey): string[] {
  const seen = new Set<string>();
  const values: string[] = [];

  for (const point of points) {
    if (point.field !== field || point.status !== 'confirmed') continue;
    const value = point.value?.trim() ?? '';
    if (value.length === 0) continue;
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      values.push(value);
    }
  }

  return values;
}

/**
 * Builds the 7-field project brief and confirmed-only deliverables checklist.
 * Any field without a confirmed value displays strictly "To be confirmed".
 */
export function buildBrief(analysis: Analysis): ProjectBrief {
  const score = calculateScore(analysis.points);

  const fields: BriefField[] = FIELD_KEYS.map((key) => {
    const status = getFieldStatus(analysis.points, key);
    const confirmedValues = getConfirmedValues(analysis.points, key);
    const editedByUser = analysis.points.some(
      (p) => p.field === key && p.editedByUser,
    );
    const chosenByClient = analysis.points.some(
      (p) => p.field === key && p.chosenByClient === true,
    );

    const displayValue =
      status === 'confirmed' && confirmedValues.length > 0
        ? confirmedValues.join('; ')
        : TO_BE_CONFIRMED;

    return {
      key,
      label: FIELD_LABELS[key],
      status,
      displayValue,
      editedByUser,
      chosenByClient,
    };
  });

  const checklist: ChecklistItem[] = [];
  const seenDeliverables = new Set<string>();
  analysis.points.forEach((point, index) => {
    if (point.field !== 'deliverables' || point.status !== 'confirmed') return;
    const text = point.value?.trim() ?? '';
    if (text.length === 0) return;
    const key = text.toLowerCase();
    if (!seenDeliverables.has(key)) {
      seenDeliverables.add(key);
      checklist.push({
        id: `deliverable-${index}`,
        text,
        editedByUser: point.editedByUser,
      });
    }
  });

  return {
    projectTitle: analysis.projectTitle.trim() || 'Project Brief',
    scoreLabel: score.label,
    fields,
    checklist,
  };
}

/**
 * Formats client questions as plain text for copying (FR-9).
 * When `points` (and optionally `conflicts`) are provided, questions that have
 * clarification options include them as A, B, C, and deadline date questions
 * include "(please share an exact date)".
 */
export function formatQuestionsForCopy(
  questions: readonly Question[],
  points?: readonly Point[],
  conflicts?: readonly SessionConflict[],
): string {
  if (questions.length === 0) {
    return 'No open questions';
  }

  const sorted = [...questions].sort((a, b) => a.priority - b.priority);
  return sorted
    .map((q, index) => {
      const baseText = q.text.trim();
      const spec = points
        ? getClarifyOptionsForField(q.field, points, conflicts ?? [])
        : null;

      if (!spec) {
        return `${index + 1}. ${baseText}`;
      }

      if (spec.kind === 'date') {
        const suffix = '(please share an exact date)';
        const textWithHint = baseText.toLowerCase().includes(suffix)
          ? baseText
          : `${baseText} ${suffix}`;
        return `${index + 1}. ${textWithHint}`;
      }

      const optionLines = spec.options.map(
        (opt) => `   ${opt.letter}. ${opt.label}`,
      );
      return `${index + 1}. ${baseText}\n${optionLines.join('\n')}`;
    })
    .join('\n');
}

/**
 * Formats the editable project brief and checklist as plain text for copying (FR-9).
 */
export function formatBriefForCopy(brief: ProjectBrief): string {
  const lines: string[] = [
    `Project Brief: ${brief.projectTitle}`,
    `Status: ${brief.scoreLabel}`,
    '',
    ...brief.fields.map((field) => `${field.label}: ${field.displayValue}`),
  ];

  lines.push('', 'Deliverables Checklist:');
  if (brief.checklist.length === 0) {
    lines.push(`- ${TO_BE_CONFIRMED}`);
  } else {
    for (const item of brief.checklist) {
      lines.push(`[ ] ${item.text}`);
    }
  }

  return lines.join('\n');
}

const STYLE_WORDS = new Set([
  'modern',
  'simple',
  'nice',
  'clean',
  'professional',
  'minimal',
  'sleek',
  'fresh',
  'good',
  'great',
  'amazing',
  'awesome',
  'user-friendly',
]);

const TIMELINE_WORDS = new Set([
  'quickly',
  'quick',
  'asap',
  'soon',
  'urgent',
  'urgently',
  'fast',
  'later',
  'flexible',
]);

const BUDGET_WORDS = new Set([
  'cheap',
  'affordable',
  'budget-friendly',
  'around',
  'approximately',
  'approx',
]);

const PAGE_NOUN_PATTERN =
  /\b(?:landing\s+pages?|pages?|screens?|sections?|views?|dashboards?)\b/i;

const FALLBACK_QUESTION_TEMPLATES: Array<{ field: FieldKey; text: string }> = [
  { field: 'timeline', text: 'What is the target deadline or launch date?' },
  { field: 'pages', text: 'Which pages or sections should be included?' },
  { field: 'content', text: 'Who will provide the text, images, and branding assets?' },
  { field: 'budget', text: 'What budget range do you have in mind?' },
  { field: 'acceptance', text: 'What must be true for you to sign off on the project?' },
  { field: 'deliverables', text: 'Which specific features or deliverables are required?' },
  { field: 'style', text: 'Do you have design references or style guidelines to follow?' },
];

function classifyVagueWordField(normalized: string): FieldKey {
  if (STYLE_WORDS.has(normalized)) return 'style';
  if (TIMELINE_WORDS.has(normalized)) return 'timeline';
  if (BUDGET_WORDS.has(normalized)) return 'budget';
  if (normalized === 'maybe' || normalized === 'probably' || normalized === 'tbd' || normalized === 'tba') {
    return 'acceptance';
  }
  return 'deliverables';
}

/**
 * Builds a deterministic local-only analysis when the AI API is unavailable (FR-11).
 * Never marks any field Confirmed:
 * - Detected vague words, dates, budgets, and counts become `unclear`
 * - Remaining fields become `missing` with note "Not checked by AI"
 */
export function buildLocalFallbackAnalysis(
  maskedText: string,
  offsetMap: readonly OffsetSegment[],
): Analysis {
  const scanned = prescanText(maskedText);
  const points: Point[] = [];
  const seenFields = new Set<FieldKey>();

  for (const match of scanned.all) {
    let field: FieldKey;
    let note: string;

    if (match.category === 'vague') {
      field = classifyVagueWordField(match.normalized);
      note = 'Vague term detected locally (not checked by AI)';
    } else if (match.category === 'date') {
      field = 'timeline';
      note = 'Date or duration detected locally (not checked by AI)';
    } else if (match.category === 'budget') {
      field = 'budget';
      note = 'Budget mention detected locally (not checked by AI)';
    } else {
      field = PAGE_NOUN_PATTERN.test(match.text) ? 'pages' : 'deliverables';
      note = 'Scope count detected locally (not checked by AI)';
    }

    seenFields.add(field);
    points.push({
      field,
      status: 'unclear',
      value: null,
      quote: match.text,
      note,
      verified: true,
      span: mapMaskedSpanToOriginal(offsetMap, match.span[0], match.span[1]),
      editedByUser: false,
    });
  }

  for (const field of FIELD_KEYS) {
    if (!seenFields.has(field)) {
      points.push({
        field,
        status: 'missing',
        value: null,
        quote: null,
        note: 'Not checked by AI',
        verified: false,
        span: null,
        editedByUser: false,
      });
    }
  }

  const questions: Question[] = FALLBACK_QUESTION_TEMPLATES.slice(0, 5).map(
    (item, idx) => ({
      field: item.field,
      text: item.text,
      priority: idx + 1,
    }),
  );

  return {
    projectTitle: 'Project Brief',
    points,
    questions,
  };
}

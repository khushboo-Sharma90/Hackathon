import type {
  FieldKey,
  Point,
  Question,
  SuggestedQuestion,
} from '../shared/types.ts';
import { getFieldStatus } from './score.ts';

export const MAX_TOTAL_QUESTIONS = 10;
export const QUESTION_LIMIT_MESSAGE =
  'Question limit reached. Remove one to add another.';

function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a question text already exists (case-insensitive, ignoring
 * punctuation and repeated spaces).
 */
export function isDuplicateQuestion(
  candidateText: string,
  existingQuestions: readonly Question[],
): boolean {
  const norm = normalizeQuestionText(candidateText);
  if (!norm) return true;
  return existingQuestions.some((q) => normalizeQuestionText(q.text) === norm);
}

/**
 * Filters AI-suggested questions:
 * - Drops empty or duplicate questions (against existing list and within batch)
 * - Drops questions for fields that are already confirmed/answered in the brief
 * - Caps at 5 suggestions
 */
export function filterSuggestedQuestions(
  rawSuggestions: ReadonlyArray<{ field: FieldKey; text: string }>,
  existingQuestions: readonly Question[],
  points: readonly Point[],
): SuggestedQuestion[] {
  const seen = new Set(
    existingQuestions.map((q) => normalizeQuestionText(q.text)),
  );
  const confirmedFields = new Set<FieldKey>();
  for (const point of points) {
    if (getFieldStatus(points, point.field) === 'confirmed') {
      confirmedFields.add(point.field);
    }
  }

  const results: SuggestedQuestion[] = [];
  for (let idx = 0; idx < rawSuggestions.length; idx += 1) {
    const item = rawSuggestions[idx]!;
    const trimmed = item.text.trim();
    const norm = normalizeQuestionText(trimmed);
    if (!norm) continue;
    if (seen.has(norm)) continue;
    if (confirmedFields.has(item.field)) continue;

    seen.add(norm);
    results.push({
      id: `sug-${idx}-${item.field}-${results.length}`,
      field: item.field,
      text: trimmed,
    });
    if (results.length >= 5) break;
  }

  return results;
}

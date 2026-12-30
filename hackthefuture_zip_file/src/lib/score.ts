import { FIELD_KEYS, type FieldKey, type Point, type Status } from '../shared/types.ts';

export interface CompletenessScore {
  confirmed: number;
  total: number;
  ratio: number;
  label: string;
  fieldStatuses: Record<FieldKey, Status>;
}

/**
 * Computes the overall status for a single brief field across all its points:
 * - 'confirmed' if at least one point is confirmed
 * - 'unclear' if none are confirmed and at least one is unclear
 * - 'missing' otherwise
 */
export function getFieldStatus(points: readonly Point[], field: FieldKey): Status {
  let hasUnclear = false;
  for (const point of points) {
    if (point.field !== field) continue;
    if (point.status === 'confirmed') return 'confirmed';
    if (point.status === 'unclear') hasUnclear = true;
  }
  return hasUnclear ? 'unclear' : 'missing';
}

/**
 * Deterministic completeness score (PROJECT.md FR-7):
 * score = fields with status confirmed / 7, shown as "X of 7 confirmed".
 */
export function calculateScore(points: readonly Point[]): CompletenessScore {
  const fieldStatuses = {} as Record<FieldKey, Status>;
  let confirmed = 0;

  for (const field of FIELD_KEYS) {
    const status = getFieldStatus(points, field);
    fieldStatuses[field] = status;
    if (status === 'confirmed') {
      confirmed += 1;
    }
  }

  const total = FIELD_KEYS.length;
  return {
    confirmed,
    total,
    ratio: total > 0 ? confirmed / total : 0,
    label: `${confirmed} of ${total} confirmed`,
    fieldStatuses,
  };
}

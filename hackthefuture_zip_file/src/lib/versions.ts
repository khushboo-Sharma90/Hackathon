import {
  FIELD_KEYS,
  FIELD_LABELS,
  TO_BE_CONFIRMED,
  type Analysis,
  type BriefVersion,
  type FieldKey,
  type Point,
  type ReplyProposal,
  type ScopeChangeItem,
} from '../shared/types.ts';
import { calculateScore, getFieldStatus } from './score.ts';

function clonePoints(points: readonly Point[]): Point[] {
  return points.map((point) => ({
    ...point,
    span: point.span ? [point.span[0], point.span[1]] : null,
    previousSnapshot: point.previousSnapshot
      ? {
          ...point.previousSnapshot,
          span: point.previousSnapshot.span
            ? [point.previousSnapshot.span[0], point.previousSnapshot.span[1]]
            : null,
        }
      : undefined,
  }));
}

export function countOpenFields(points: readonly Point[]): number {
  let open = 0;
  for (const field of FIELD_KEYS) {
    if (getFieldStatus(points, field) !== 'confirmed') {
      open += 1;
    }
  }
  return open;
}

export function getDisplayValueForField(
  points: readonly Point[],
  field: FieldKey,
): string {
  const status = getFieldStatus(points, field);
  if (status !== 'confirmed') {
    return TO_BE_CONFIRMED;
  }
  const values = points
    .filter((p) => p.field === field && p.status === 'confirmed')
    .map((p) => p.value?.trim() ?? '')
    .filter((v) => v.length > 0);
  return values.length > 0 ? values.join('; ') : TO_BE_CONFIRMED;
}

export function createBriefVersion(
  existingVersions: readonly BriefVersion[],
  analysis: Analysis,
  reason: 'agreed' | 'scope_change',
  summary: string,
  now: Date = new Date(),
): BriefVersion {
  const versionNumber = existingVersions.length + 1;
  const score = calculateScore(analysis.points);
  return {
    id: `v${versionNumber}-${now.getTime()}`,
    versionNumber,
    label: `v${versionNumber}`,
    createdAt: now.toISOString(),
    reason,
    summary,
    projectTitle: analysis.projectTitle.trim() || 'Project Brief',
    points: clonePoints(analysis.points),
    scoreConfirmed: score.confirmed,
    scoreTotal: score.total,
  };
}

/**
 * Applies an accepted reply proposal to a copy of the points array.
 * Does not mutate the original request or any older saved version.
 */
export function applyReplyProposal(
  points: readonly Point[],
  proposal: ReplyProposal,
): Point[] {
  const trimmed = proposal.newValue.trim();
  if (!trimmed) return clonePoints(points);

  const firstIndex = points.findIndex((p) => p.field === proposal.field);
  if (firstIndex === -1) {
    return [
      ...clonePoints(points),
      {
        field: proposal.field,
        status: 'confirmed',
        value: trimmed,
        quote: proposal.quote,
        note: proposal.note || 'Accepted from client reply',
        verified: proposal.verified,
        span: null,
        editedByUser: true,
      },
    ];
  }

  return points.map((point, idx) => {
    if (idx !== firstIndex) {
      return {
        ...point,
        span: point.span ? [point.span[0], point.span[1]] : null,
      };
    }
    return {
      ...point,
      status: 'confirmed',
      value: trimmed,
      quote: proposal.quote ?? point.quote,
      note: proposal.note || 'Accepted from client reply',
      verified: proposal.verified,
      editedByUser: true,
      chosenByClient: undefined,
      previousSnapshot: undefined,
    };
  });
}

export function formatVersionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Applies an approved scope change (new / changed / removed) to a copy of the
 * brief points. Never mutates the original points or older versions.
 */
export function applyScopeChange(
  points: readonly Point[],
  item: ScopeChangeItem,
): Point[] {
  if (!item.field) return clonePoints(points);
  if (item.label !== 'new' && item.label !== 'changed' && item.label !== 'removed') {
    return clonePoints(points);
  }

  const nextPoints = clonePoints(points);
  const valueText = (item.newValue ?? item.summary).trim();

  if (item.label === 'new') {
    nextPoints.push({
      field: item.field,
      status: 'confirmed',
      value: valueText,
      quote: item.quote,
      note: item.note || 'Approved scope addition',
      verified: item.verified,
      span: null,
      editedByUser: true,
    });
    return nextPoints;
  }

  if (item.label === 'changed') {
    const firstIdx = nextPoints.findIndex((p) => p.field === item.field);
    if (firstIdx === -1) {
      nextPoints.push({
        field: item.field,
        status: 'confirmed',
        value: valueText,
        quote: item.quote,
        note: item.note || 'Approved scope change',
        verified: item.verified,
        span: null,
        editedByUser: true,
      });
      return nextPoints;
    }
    const target = nextPoints[firstIdx]!;
    nextPoints[firstIdx] = {
      ...target,
      status: 'confirmed',
      value: valueText,
      quote: item.quote ?? target.quote,
      note: item.note || 'Approved scope change',
      verified: item.verified,
      editedByUser: true,
      chosenByClient: undefined,
      previousSnapshot: undefined,
    };
    return nextPoints;
  }

  // label === 'removed'
  const firstIdx = nextPoints.findIndex((p) => p.field === item.field);
  if (firstIdx !== -1) {
    nextPoints[firstIdx] = {
      ...nextPoints[firstIdx]!,
      status: 'missing',
      value: null,
      quote: item.quote ?? nextPoints[firstIdx]!.quote,
      note: `Removed: ${item.summary}`,
      verified: item.verified,
      editedByUser: true,
      chosenByClient: undefined,
      previousSnapshot: undefined,
    };
  }
  return nextPoints;
}

export interface BriefFieldDiff {
  field: FieldKey;
  label: string;
  savedValue: string;
  currentValue: string;
}

export function getLatestVersion(
  versions: readonly BriefVersion[] | undefined,
): BriefVersion | null {
  if (!versions || versions.length === 0) return null;
  return versions[versions.length - 1] ?? null;
}

/**
 * Compares the live working brief against a saved version snapshot.
 * Returns a list of changed fields (and whether the project title changed).
 */
export function diffBriefAgainstVersion(
  currentAnalysis: Analysis,
  version: BriefVersion,
): { titleChanged: boolean; fields: BriefFieldDiff[] } {
  const titleChanged =
    (currentAnalysis.projectTitle.trim() || 'Project Brief') !==
    (version.projectTitle.trim() || 'Project Brief');

  const fields: BriefFieldDiff[] = [];
  for (const field of FIELD_KEYS) {
    const savedValue = getDisplayValueForField(version.points, field);
    const currentValue = getDisplayValueForField(currentAnalysis.points, field);
    const savedStatus = getFieldStatus(version.points, field);
    const currentStatus = getFieldStatus(currentAnalysis.points, field);
    if (savedValue !== currentValue || savedStatus !== currentStatus) {
      fields.push({
        field,
        label: FIELD_LABELS[field],
        savedValue,
        currentValue,
      });
    }
  }

  return { titleChanged, fields };
}

export function hasChangesSinceVersion(
  currentAnalysis: Analysis,
  version: BriefVersion,
): boolean {
  const diff = diffBriefAgainstVersion(currentAnalysis, version);
  return diff.titleChanged || diff.fields.length > 0;
}

export function cloneVersionPoints(version: BriefVersion): Point[] {
  return clonePoints(version.points);
}

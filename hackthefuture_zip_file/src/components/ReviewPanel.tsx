import { ListChecks } from 'lucide-react';
import { UNVERIFIED_LABEL } from '../lib/grounding.ts';
import {
  FIELD_LABELS,
  STATUSES,
  type Point,
  type Status,
} from '../shared/types.ts';
import { FieldIcon } from './FieldIcon.tsx';
import { StatusBadge } from './StatusBadge.tsx';

interface ReviewPanelProps {
  points: Point[];
  conflictMessages: string[];
  selectedIndex: number | null;
  isAgreed?: boolean;
  onSelectPoint: (index: number) => void;
  onUpdateStatus: (index: number, status: Status) => void;
  onUpdateValue: (index: number, value: string) => void;
}

export function ReviewPanel({
  points,
  conflictMessages,
  selectedIndex,
  isAgreed = false,
  onSelectPoint,
  onUpdateStatus,
  onUpdateValue,
}: ReviewPanelProps) {
  return (
    <section
      aria-labelledby="review-panel-heading"
      className="flex h-full min-h-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex min-h-[72px] shrink-0 flex-col justify-center border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <h2
          id="review-panel-heading"
          className="flex items-center gap-2 text-sm font-semibold text-slate-900"
        >
          <ListChecks
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-slate-600"
          />
          <span>Structured review</span>
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          AI suggestions verified by code. Click any item to inspect its quote or edit its status.
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-3 p-4 lg:overflow-y-auto">
        {conflictMessages.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
          >
            <p className="font-semibold">Conflicts detected</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {conflictMessages.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {points.map((point, index) => {
          const isSelected = selectedIndex === index;
          const isUnverified =
            point.status === 'unclear' &&
            !point.verified &&
            point.note.startsWith(UNVERIFIED_LABEL);

          return (
            <article
              key={`${point.field}-${index}`}
              className={`rounded-lg border p-3 transition-colors ${
                isSelected
                  ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900/10'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectPoint(index)}
                  className="text-left focus:outline-none focus-visible:underline"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <FieldIcon field={point.field} className="shrink-0 text-slate-500" />
                    <span>{FIELD_LABELS[point.field]}</span>
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={point.status} unverified={isUnverified} />
                    {point.chosenByClient && (
                      <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        Chosen by client
                      </span>
                    )}
                    {point.editedByUser && (
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                        Edited by you
                      </span>
                    )}
                  </div>
                </button>

                <label className="sr-only" htmlFor={`status-${index}`}>
                  Status for {FIELD_LABELS[point.field]}
                </label>
                <select
                  id={`status-${index}`}
                  disabled={isAgreed}
                  value={point.status}
                  onChange={(e) => onUpdateStatus(index, e.target.value as Status)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                >
                  {STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption === 'confirmed'
                        ? 'Confirmed'
                        : statusOption === 'unclear'
                          ? 'Unclear'
                          : 'Missing'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2.5 space-y-2">
                <div>
                  <label
                    htmlFor={`point-value-${index}`}
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    {point.status === 'confirmed'
                      ? 'Confirmed detail'
                      : 'Add detail (sets status to Confirmed)'}
                  </label>
                  <input
                    id={`point-value-${index}`}
                    type="text"
                    disabled={isAgreed}
                    value={point.value ?? ''}
                    placeholder={
                      point.status === 'confirmed'
                        ? 'Enter confirmed detail...'
                        : 'To be confirmed'
                    }
                    onFocus={() => onSelectPoint(index)}
                    onChange={(e) => onUpdateValue(index, e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                {point.quote && (
                  <button
                    type="button"
                    onClick={() => onSelectPoint(index)}
                    className="block w-full rounded border-l-2 border-slate-300 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-600 hover:border-slate-500 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    &ldquo;{point.quote}&rdquo;
                  </button>
                )}

                {point.note && (
                  <p className="text-xs text-slate-500 leading-snug">{point.note}</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

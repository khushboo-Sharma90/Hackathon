import { FilePenLine } from 'lucide-react';
import { buildBrief } from '../lib/brief.ts';
import { calculateScore } from '../lib/score.ts';
import {
  TO_BE_CONFIRMED,
  type Analysis,
  type FieldKey,
} from '../shared/types.ts';
import { Checklist } from './Checklist.tsx';
import { FieldIcon } from './FieldIcon.tsx';
import { StatusBadge } from './StatusBadge.tsx';

interface BriefPanelProps {
  analysis: Analysis;
  highlightedField?: FieldKey | null;
  isAgreed?: boolean;
  onUpdateTitle: (title: string) => void;
  onUpdateFieldValue: (field: FieldKey, value: string) => void;
  onEditDeliverable: (index: number, value: string) => void;
  onRemoveDeliverable: (index: number) => void;
  onAddDeliverable: (value: string) => void;
}

export function BriefPanel({
  analysis,
  highlightedField = null,
  isAgreed = false,
  onUpdateTitle,
  onUpdateFieldValue,
  onEditDeliverable,
  onRemoveDeliverable,
  onAddDeliverable,
}: BriefPanelProps) {
  const score = calculateScore(analysis.points);
  const brief = buildBrief(analysis);
  const percent = Math.round(score.ratio * 100);

  return (
    <section
      aria-labelledby="brief-panel-heading"
      className="flex h-full min-h-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex min-h-[72px] shrink-0 flex-col justify-center border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="brief-panel-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900"
          >
            <FilePenLine
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-slate-600"
            />
            <span>Editable brief</span>
          </h2>
          <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            {score.label}
          </span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={score.confirmed}
          aria-valuemin={0}
          aria-valuemax={score.total}
          aria-label="Brief completeness"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 p-4 lg:overflow-y-auto">
        {isAgreed && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Agreed. Use Scope Guard to make changes.
          </p>
        )}
        <div>
          <label
            htmlFor="project-title"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Project title
          </label>
          <input
            id="project-title"
            type="text"
            disabled={isAgreed}
            value={analysis.projectTitle}
            onChange={(e) => onUpdateTitle(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        <div className="space-y-3">
          {brief.fields.map((field) => {
            const isConfirmed = field.status === 'confirmed';
            const inputValue = isConfirmed ? field.displayValue : '';

            return (
              <div
                key={field.key}
                className={`rounded-lg border p-2.5 transition-colors ${
                  highlightedField === field.key
                    ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300'
                    : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label
                    htmlFor={`brief-field-${field.key}`}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                  >
                    <FieldIcon field={field.key} className="shrink-0 text-slate-500" />
                    <span>{field.label}</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {field.chosenByClient && (
                      <span className="rounded-full border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                        Chosen by client
                      </span>
                    )}
                    {field.editedByUser && (
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                        Edited by you
                      </span>
                    )}
                    <StatusBadge status={field.status} />
                  </div>
                </div>
                <input
                  id={`brief-field-${field.key}`}
                  type="text"
                  disabled={isAgreed}
                  value={inputValue}
                  placeholder={TO_BE_CONFIRMED}
                  onChange={(e) => onUpdateFieldValue(field.key, e.target.value)}
                  className={`mt-1.5 w-full rounded-md border px-2.5 py-1.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 ${
                    isConfirmed
                      ? 'border-slate-200 bg-white text-slate-900'
                      : 'border-dashed border-slate-300 bg-white text-slate-700 placeholder:text-slate-500 placeholder:italic'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 pt-4">
          <Checklist
            points={analysis.points}
            disabled={isAgreed}
            onEditDeliverable={onEditDeliverable}
            onRemoveDeliverable={onRemoveDeliverable}
            onAddDeliverable={onAddDeliverable}
          />
        </div>
      </div>
    </section>
  );
}

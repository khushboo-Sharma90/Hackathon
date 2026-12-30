import { MessageSquareText } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Point } from '../shared/types.ts';

interface OriginalPanelProps {
  originalText: string;
  selectedPoint: Point | null;
  maskCounts: {
    email: number;
    phone: number;
    link: number;
    key: number;
  };
}

function formatMaskSummary(counts: OriginalPanelProps['maskCounts']): string {
  const parts: string[] = [];
  if (counts.email > 0) parts.push(`${counts.email} email${counts.email === 1 ? '' : 's'}`);
  if (counts.phone > 0) parts.push(`${counts.phone} phone${counts.phone === 1 ? '' : 's'}`);
  if (counts.link > 0) parts.push(`${counts.link} link${counts.link === 1 ? '' : 's'}`);
  if (counts.key > 0) parts.push(`${counts.key} key${counts.key === 1 ? '' : 's'}`);
  return parts.length > 0 ? `Masked before API: ${parts.join(', ')}` : 'No sensitive patterns masked';
}

export function OriginalPanel({
  originalText,
  selectedPoint,
  maskCounts,
}: OriginalPanelProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const validSpan =
    selectedPoint?.span &&
    selectedPoint.span[0] >= 0 &&
    selectedPoint.span[1] > selectedPoint.span[0] &&
    selectedPoint.span[1] <= originalText.length
      ? selectedPoint.span
      : null;

  useEffect(() => {
    if (validSpan && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [validSpan]);

  const highlightClass =
    selectedPoint?.status === 'confirmed'
      ? 'bg-emerald-200/80 text-emerald-950 rounded px-0.5 ring-1 ring-emerald-400'
      : 'bg-amber-200/85 text-amber-950 rounded px-0.5 ring-1 ring-amber-400';

  return (
    <section
      aria-labelledby="original-panel-heading"
      className="flex h-full min-h-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex min-h-[72px] shrink-0 flex-col justify-center border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="original-panel-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900"
          >
            <MessageSquareText
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-slate-600"
            />
            <span>Original request</span>
          </h2>
          <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
            Read-only
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Select a point in the review panel to highlight its exact quote.
        </p>
      </div>

      <div className="min-h-0 flex-1 p-4 lg:overflow-y-auto">
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 font-normal">
          {validSpan ? (
            <>
              {originalText.slice(0, validSpan[0])}
              <mark ref={markRef} className={highlightClass}>
                {originalText.slice(validSpan[0], validSpan[1])}
              </mark>
              {originalText.slice(validSpan[1])}
            </>
          ) : (
            originalText
          )}
        </p>

        {selectedPoint && !validSpan && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {selectedPoint.status === 'missing'
              ? 'This field was not mentioned in the message, so there is no quote to highlight.'
              : 'No verified quote span is available in the original message for this point.'}
          </p>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        {formatMaskSummary(maskCounts)}
      </div>
    </section>
  );
}

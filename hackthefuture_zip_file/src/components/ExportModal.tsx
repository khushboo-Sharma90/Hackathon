import { useEffect, useState } from 'react';
import {
  buildBrief,
  formatBriefForCopy,
  formatQuestionsForCopy,
} from '../lib/brief.ts';
import type { Analysis, SessionConflict } from '../shared/types.ts';

export type ExportMode = 'questions' | 'brief';

interface ExportModalProps {
  isOpen: boolean;
  initialMode: ExportMode;
  analysis: Analysis;
  conflicts?: readonly SessionConflict[];
  onClose: () => void;
}

export function ExportModal({
  isOpen,
  initialMode,
  analysis,
  conflicts = [],
  onClose,
}: ExportModalProps) {
  const [mode, setMode] = useState<ExportMode>(initialMode);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    setMode(initialMode);
    setCopyStatus('idle');
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const previewText =
    mode === 'questions'
      ? formatQuestionsForCopy(analysis.questions, analysis.points, conflicts)
      : formatBriefForCopy(buildBrief(analysis));

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id="export-modal-title" className="text-base font-semibold text-slate-900">
            Preview &amp; copy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Close
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              setMode('questions');
              setCopyStatus('idle');
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'questions'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Client questions
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('brief');
              setCopyStatus('idle');
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'brief'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Draft brief
          </button>
        </div>

        <div className="p-5 space-y-3">
          <label htmlFor="export-preview-text" className="sr-only">
            Plain text preview
          </label>
          <textarea
            id="export-preview-text"
            readOnly
            rows={10}
            value={previewText}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-slate-900 focus:outline-none"
          />

          <p className="text-xs text-slate-500">
            Nothing is sent to a client automatically. Review the text above, copy it, and share
            it yourself.
          </p>

          {copyStatus === 'copied' && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
            >
              Copied to clipboard!
            </p>
          )}
          {copyStatus === 'error' && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              Clipboard access was blocked. Select the text above and press Ctrl+C / Cmd+C.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => {
              void handleCopy();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            {mode === 'questions' ? 'Copy questions' : 'Copy brief'}
          </button>
        </div>
      </div>
    </div>
  );
}

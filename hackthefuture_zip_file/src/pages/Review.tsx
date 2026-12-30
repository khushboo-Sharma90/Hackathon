import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Copy,
  FolderOpen,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefPanel } from '../components/BriefPanel.tsx';
import { ExportModal, type ExportMode } from '../components/ExportModal.tsx';
import { OriginalPanel } from '../components/OriginalPanel.tsx';
import { QuestionList } from '../components/QuestionList.tsx';
import { ReviewPanel } from '../components/ReviewPanel.tsx';
import { ScopeGuardPanel } from '../components/ScopeGuardPanel.tsx';
import { calculateScore } from '../lib/score.ts';
import {
  countOpenFields,
  diffBriefAgainstVersion,
  getLatestVersion,
} from '../lib/versions.ts';
import type {
  FieldKey,
  ReviewSession,
  ScopeChangeLabel,
  Status,
  SuggestedQuestion,
} from '../shared/types.ts';

interface ReviewProps {
  session: ReviewSession | null;
  isRetrying: boolean;
  isCheckingReply: boolean;
  replyError: string | null;
  isCheckingScope: boolean;
  scopeError: string | null;
  scopeFeedback: { kind: 'success' | 'error'; message: string } | null;
  isScopeGuardOpen: boolean;
  highlightedField: FieldKey | null;
  suggestedQuestions: readonly SuggestedQuestion[];
  isSuggestingQuestions: boolean;
  suggestError: string | null;
  onToggleScopeGuard: (open: boolean) => void;
  draftCount: number;
  storageError: string | null;
  onOpenDrafts: () => void;
  onRetry: () => void;
  onUpdatePointStatus: (index: number, status: Status) => void;
  onUpdatePointValue: (index: number, value: string) => void;
  onUpdateTitle: (title: string) => void;
  onUpdateFieldValue: (field: FieldKey, value: string) => void;
  onAddDeliverable: (value: string) => void;
  onRemoveDeliverable: (index: number) => void;
  onUpdateQuestionText: (index: number, text: string) => void;
  onRemoveQuestion: (index: number) => void;
  onMoveQuestion: (index: number, direction: 'up' | 'down') => void;
  onAddQuestion: (field: FieldKey, text: string) => void;
  onConfirmClientChoice: (field: FieldKey, value: string) => void;
  onUndoClientChoice: (field: FieldKey) => void;
  onCheckClientReply: (replyText: string) => void;
  onAcceptReplyItem: (proposalId: string) => void;
  onRejectReplyItem: (proposalId: string) => void;
  onClearReplyItems: () => void;
  onMarkAsAgreed: () => void;
  onCheckScopeChanges: (message: string) => void;
  onUpdateScopeLabel: (id: string, label: ScopeChangeLabel) => void;
  onUpdateScopeField: (id: string, field: FieldKey | null) => void;
  onApproveScopeItem: (id: string) => void;
  onRejectScopeItem: (id: string) => void;
  onAddManualScopeItem: (item: {
    label: ScopeChangeLabel;
    field: FieldKey | null;
    summary: string;
    quote: string;
  }) => void;
  onSaveDriftAsVersion: () => void;
  onRestoreLatestVersion: () => void;
  onSuggestQuestions: () => void;
  onAddSuggestedQuestion: (suggestion: SuggestedQuestion) => void;
  onDismissSuggestedQuestion: (id: string) => void;
}

export function Review({
  session,
  isRetrying,
  isCheckingReply,
  replyError,
  isCheckingScope,
  scopeError,
  scopeFeedback,
  isScopeGuardOpen,
  highlightedField,
  suggestedQuestions,
  isSuggestingQuestions,
  suggestError,
  onToggleScopeGuard,
  draftCount,
  storageError,
  onOpenDrafts,
  onRetry,
  onUpdatePointStatus,
  onUpdatePointValue,
  onUpdateTitle,
  onUpdateFieldValue,
  onAddDeliverable,
  onRemoveDeliverable,
  onUpdateQuestionText,
  onRemoveQuestion,
  onMoveQuestion,
  onAddQuestion,
  onConfirmClientChoice,
  onUndoClientChoice,
  onCheckClientReply,
  onAcceptReplyItem,
  onRejectReplyItem,
  onClearReplyItems,
  onMarkAsAgreed,
  onCheckScopeChanges,
  onUpdateScopeLabel,
  onUpdateScopeField,
  onApproveScopeItem,
  onRejectScopeItem,
  onAddManualScopeItem,
  onSaveDriftAsVersion,
  onRestoreLatestVersion,
  onSuggestQuestions,
  onAddSuggestedQuestion,
  onDismissSuggestedQuestion,
}: ReviewProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [exportState, setExportState] = useState<{ open: boolean; mode: ExportMode }>({
    open: false,
    mode: 'questions',
  });

  if (!session) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-semibold text-slate-900">No message analyzed yet</h1>
        <p className="mt-2 text-sm text-slate-600">
          Paste a client request on the home page to generate a verified project brief.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          Go to Home
        </Link>
      </div>
    );
  }

  const score = calculateScore(session.analysis.points);
  const openFieldCount = countOpenFields(session.analysis.points);
  const versions = session.versions ?? [];
  const scopeChanges = session.scopeChanges ?? [];
  const pendingScopeCount = scopeChanges.filter((item) => item.status === 'pending').length;
  const agreedVersion =
    (session.agreedVersionId
      ? versions.find((v) => v.id === session.agreedVersionId)
      : versions[0]) ?? null;
  const latestVersion = getLatestVersion(versions);
  const isAgreed = agreedVersion !== null;
  const driftDiff = latestVersion
    ? diffBriefAgainstVersion(session.analysis, latestVersion)
    : { titleChanged: false, fields: [] };
  const hasDrift =
    latestVersion !== null &&
    (driftDiff.titleChanged || driftDiff.fields.length > 0);
  const nextVersionLabel = `v${versions.length + 1}`;
  const selectedPoint =
    selectedIndex !== null ? session.analysis.points[selectedIndex] ?? null : null;

  function openAndScrollScopeGuard() {
    onToggleScopeGuard(true);
    setTimeout(() => {
      document
        .getElementById('scope-guard')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  function openExport(mode: ExportMode) {
    setExportState({ open: true, mode });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 min-[1200px]:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap"
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>New message</span>
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {session.analysis.projectTitle}
              </h1>
              <p className="text-[11px] text-slate-600">Unblur review workspace</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 whitespace-nowrap">
              {score.label}
              {latestVersion ? ` · ${latestVersion.label}` : ''}
            </span>
            <button
              type="button"
              onClick={onOpenDrafts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <FolderOpen size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Drafts{draftCount > 0 ? ` (${draftCount})` : ''}</span>
            </button>
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Info size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>About</span>
            </Link>
            <button
              type="button"
              disabled={!agreedVersion}
              title={
                agreedVersion
                  ? 'Open Scope Guard'
                  : 'Mark brief as agreed to unlock Scope Guard'
              }
              onClick={openAndScrollScopeGuard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {agreedVersion ? (
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>
                Scope Guard
                {pendingScopeCount > 0 ? ` (${pendingScopeCount} pending)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => openExport('questions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Copy questions</span>
            </button>
            <button
              type="button"
              onClick={() => openExport('brief')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Copy brief</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Workflow progress"
          className="border-t border-slate-200 bg-slate-50/90"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                agreedVersion ? 'text-slate-600' : 'text-blue-700'
              }`}
            >
              Clarify
            </span>
            <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" className="text-slate-400" />
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                latestVersion ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {latestVersion && <Lock size={12} strokeWidth={1.75} aria-hidden="true" />}
              <span>Agreed{latestVersion ? ` (${latestVersion.label})` : ''}</span>
            </span>
            <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" className="text-slate-400" />
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                agreedVersion ? 'text-slate-700' : 'text-slate-400'
              }`}
            >
              <ShieldCheck size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>Scope Guard</span>
            </span>
            {!agreedVersion && (
              <span className="ml-auto text-[11px] text-slate-600">
                Mark brief as agreed to unlock Scope Guard
              </span>
            )}
          </div>
        </nav>
      </header>

      {storageError && (
        <div
          role="alert"
          className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-800"
        >
          <div className="mx-auto max-w-[1440px]">{storageError}</div>
        </div>
      )}

      {session.isFallback && (
        <div
          role="alert"
          className="border-b border-amber-300 bg-amber-50 px-4 py-3"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-950">
              <p className="font-semibold">AI analysis unavailable</p>
              <p className="mt-0.5 text-amber-900">
                {session.fallbackReason
                  ? `${session.fallbackReason} `
                  : ''}
                Showing local rule-based results only. Nothing is marked Confirmed until you review
                it.
              </p>
            </div>
            <button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              {isRetrying ? (
                <>
                  <span
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-300 border-t-amber-800"
                    aria-hidden="true"
                  />
                  Retrying...
                </>
              ) : (
                'Retry AI analysis'
              )}
            </button>
          </div>
        </div>
      )}

      {hasDrift && latestVersion && (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50 px-4 py-3"
        >
          <div className="mx-auto max-w-[1440px] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-amber-900">
                <AlertCircle
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-amber-700"
                />
                <span>
                  This brief was changed after <strong>{latestVersion.label}</strong> without a new
                  saved version. <strong>{latestVersion.label}</strong> has not been modified.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRestoreConfirm(false);
                    onSaveDriftAsVersion();
                  }}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Save current state as {nextVersionLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRestoreConfirm(true)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Restore {latestVersion.label}
                </button>
              </div>
            </div>

            {showRestoreConfirm && (
              <div className="rounded-lg border border-amber-300 bg-white p-3 text-xs text-slate-800">
                <p className="font-semibold text-slate-900">
                  Restore {latestVersion.label}? These current changes will be lost:
                </p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-slate-700">
                  {driftDiff.titleChanged && (
                    <li>
                      Project title: &ldquo;{session.analysis.projectTitle}&rdquo; &rarr; &ldquo;
                      {latestVersion.projectTitle}&rdquo;
                    </li>
                  )}
                  {driftDiff.fields.map((f) => (
                    <li key={f.field}>
                      {f.label}: &ldquo;{f.currentValue}&rdquo; &rarr; &ldquo;{f.savedValue}&rdquo;
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRestoreConfirm(false);
                      onRestoreLatestVersion();
                    }}
                    className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    Confirm restore {latestVersion.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRestoreConfirm(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 lg:h-[600px] lg:grid-cols-3">
          <div className="min-h-0 h-full">
            <OriginalPanel
              originalText={session.originalText}
              selectedPoint={selectedPoint}
              maskCounts={session.maskCounts}
            />
          </div>

          <div className="min-h-0 h-full">
            <ReviewPanel
              points={session.analysis.points}
              conflictMessages={session.conflictMessages}
              selectedIndex={selectedIndex}
              isAgreed={isAgreed}
              onSelectPoint={setSelectedIndex}
              onUpdateStatus={onUpdatePointStatus}
              onUpdateValue={onUpdatePointValue}
            />
          </div>

          <div className="min-h-0 h-full">
            <BriefPanel
              analysis={session.analysis}
              highlightedField={highlightedField}
              isAgreed={isAgreed}
              onUpdateTitle={onUpdateTitle}
              onUpdateFieldValue={onUpdateFieldValue}
              onEditDeliverable={onUpdatePointValue}
              onRemoveDeliverable={onRemoveDeliverable}
              onAddDeliverable={onAddDeliverable}
            />
          </div>
        </div>

        <div className="mt-5 w-full">
          <QuestionList
            questions={session.analysis.questions}
            points={session.analysis.points}
            conflicts={session.conflicts ?? []}
            pendingReplyItems={session.pendingReplyItems ?? []}
            isCheckingReply={isCheckingReply}
            replyError={replyError}
            openFieldCount={openFieldCount}
            agreedVersion={agreedVersion}
            latestVersion={latestVersion}
            suggestedQuestions={suggestedQuestions}
            isSuggestingQuestions={isSuggestingQuestions}
            suggestError={suggestError}
            onOpenScopeGuard={openAndScrollScopeGuard}
            onSuggestQuestions={onSuggestQuestions}
            onAddSuggestedQuestion={onAddSuggestedQuestion}
            onDismissSuggestedQuestion={onDismissSuggestedQuestion}
            onUpdateText={onUpdateQuestionText}
            onRemove={onRemoveQuestion}
            onMove={onMoveQuestion}
            onAdd={onAddQuestion}
            onOpenCopyModal={() => openExport('questions')}
            onConfirmClientChoice={onConfirmClientChoice}
            onUndoClientChoice={onUndoClientChoice}
            onCheckClientReply={onCheckClientReply}
            onAcceptReplyItem={onAcceptReplyItem}
            onRejectReplyItem={onRejectReplyItem}
            onClearReplyItems={onClearReplyItems}
            onMarkAsAgreed={onMarkAsAgreed}
          />
        </div>

        {isScopeGuardOpen && (
          <div className="mt-5 w-full">
            <ScopeGuardPanel
              versions={versions}
              agreedVersion={agreedVersion}
              scopeChanges={scopeChanges}
              scopeCheckNoChanges={session.scopeCheckNoChanges ?? false}
              isCheckingScope={isCheckingScope}
              scopeError={scopeError}
              scopeFeedback={scopeFeedback}
              onHide={() => onToggleScopeGuard(false)}
              onCheckScopeChanges={onCheckScopeChanges}
              onUpdateScopeLabel={onUpdateScopeLabel}
              onUpdateScopeField={onUpdateScopeField}
              onApproveScopeItem={onApproveScopeItem}
              onRejectScopeItem={onRejectScopeItem}
              onAddManualScopeItem={onAddManualScopeItem}
            />
          </div>
        )}
      </main>

      <ExportModal
        isOpen={exportState.open}
        initialMode={exportState.mode}
        analysis={session.analysis}
        conflicts={session.conflicts ?? []}
        onClose={() => setExportState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}

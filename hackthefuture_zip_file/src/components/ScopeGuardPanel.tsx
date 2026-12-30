import {
  AlertCircle,
  Check,
  CheckCircle2,
  HelpCircle,
  History,
  Lock,
  Plus,
  Repeat,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatVersionDate } from '../lib/versions.ts';
import {
  FIELD_KEYS,
  FIELD_LABELS,
  MAX_INPUT_LENGTH,
  SCOPE_CHANGE_LABELS,
  type BriefVersion,
  type FieldKey,
  type ScopeChangeItem,
  type ScopeChangeLabel,
} from '../shared/types.ts';

interface ScopeGuardPanelProps {
  versions: readonly BriefVersion[];
  agreedVersion: BriefVersion | null;
  scopeChanges: readonly ScopeChangeItem[];
  scopeCheckNoChanges: boolean;
  isCheckingScope: boolean;
  scopeError: string | null;
  scopeFeedback: { kind: 'success' | 'error'; message: string } | null;
  onHide: () => void;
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
}

const LABEL_META: Record<
  ScopeChangeLabel,
  { text: string; classes: string }
> = {
  new: {
    text: 'New',
    classes: 'border-orange-200 bg-orange-50 text-orange-800',
  },
  changed: {
    text: 'Changed',
    classes: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  removed: {
    text: 'Removed',
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  already_agreed: {
    text: 'Already agreed',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  question: {
    text: 'Question',
    classes: 'border-purple-200 bg-purple-50 text-purple-800',
  },
  unclear: {
    text: 'Unclear',
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
  },
};

function ScopeLabelIcon({ label }: { label: ScopeChangeLabel }) {
  const props = {
    size: 13,
    strokeWidth: 1.75,
    'aria-hidden': true as const,
    className: 'shrink-0',
  };
  switch (label) {
    case 'new':
      return <Plus {...props} />;
    case 'changed':
      return <Repeat {...props} />;
    case 'removed':
      return <Trash2 {...props} />;
    case 'already_agreed':
      return <Check {...props} />;
    case 'question':
      return <HelpCircle {...props} />;
    case 'unclear':
      return <AlertCircle {...props} />;
  }
}

function ScopeLabelBadge({ label }: { label: ScopeChangeLabel }) {
  const meta = LABEL_META[label];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.classes}`}
    >
      <ScopeLabelIcon label={label} />
      <span>{meta.text}</span>
    </span>
  );
}

export function ScopeGuardPanel({
  versions,
  agreedVersion,
  scopeChanges,
  scopeCheckNoChanges,
  isCheckingScope,
  scopeError,
  scopeFeedback,
  onHide,
  onCheckScopeChanges,
  onUpdateScopeLabel,
  onUpdateScopeField,
  onApproveScopeItem,
  onRejectScopeItem,
  onAddManualScopeItem,
}: ScopeGuardPanelProps) {
  const [messageText, setMessageText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(
    () => scopeChanges.length === 0,
  );
  const [showDetails, setShowDetails] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualLabel, setManualLabel] = useState<ScopeChangeLabel>('new');
  const [manualField, setManualField] = useState<FieldKey | ''>('deliverables');
  const [manualSummary, setManualSummary] = useState('');
  const [manualQuote, setManualQuote] = useState('');

  const latestVersion = versions[versions.length - 1] ?? null;
  const pendingCount = scopeChanges.filter((item) => item.status === 'pending').length;
  const approvedCount = scopeChanges.filter((item) => item.status === 'approved').length;
  const rejectedCount = scopeChanges.filter((item) => item.status === 'rejected').length;
  const allDecided = scopeChanges.length > 0 && pendingCount === 0;

  // Clear and hide the paste box automatically when all items are decided
  useEffect(() => {
    if (allDecided) {
      setMessageText('');
      setShowPasteBox(false);
    } else if (scopeChanges.length === 0) {
      setShowPasteBox(true);
    }
  }, [allDecided, scopeChanges.length]);

  const trimmed = messageText.trim();
  const isOverLimit = messageText.length > MAX_INPUT_LENGTH;
  const canCheck = Boolean(agreedVersion) && trimmed.length > 0 && !isOverLimit && !isCheckingScope;

  function handleCheck() {
    if (!canCheck) return;
    setShowDetails(true);
    onCheckScopeChanges(messageText);
  }

  function handleCheckAnotherMessage() {
    setMessageText('');
    setShowDetails(false);
    setShowManualForm(false);
    setShowPasteBox(true);
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const summary = manualSummary.trim();
    if (!summary) return;
    onAddManualScopeItem({
      label: manualLabel,
      field: manualField === '' ? null : manualField,
      summary,
      quote: manualQuote.trim(),
    });
    setManualSummary('');
    setManualQuote('');
    setShowManualForm(false);
    setShowDetails(true);
  }

  return (
    <section
      id="scope-guard"
      aria-labelledby="scope-guard-heading"
      className="scroll-mt-24 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div>
          <h2
            id="scope-guard-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900"
          >
            <ShieldCheck
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-slate-600"
            />
            <span>Scope Guard</span>
            {latestVersion && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                <Lock size={11} strokeWidth={1.75} aria-hidden="true" />
                <span>{latestVersion.label}</span>
              </span>
            )}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Compare later client messages against the agreed brief to catch new requests, changes, and removals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {agreedVersion && (
            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Add change manually</span>
            </button>
          )}
          <button
            type="button"
            disabled={versions.length === 0}
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <History size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>History ({versions.length})</span>
          </button>
          <button
            type="button"
            onClick={onHide}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Hide
          </button>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {scopeFeedback && (
          <div
            role={scopeFeedback.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              scopeFeedback.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {scopeFeedback.kind === 'error' ? (
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            ) : (
              <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            )}
            <span>{scopeFeedback.message}</span>
          </div>
        )}
        {!agreedVersion ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-xs text-slate-600">
            <Lock size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-slate-500" />
            <span>
              Mark brief as agreed in the <strong>Client questions</strong> panel to lock <strong>v1</strong> and unlock Scope Guard.
            </span>
          </div>
        ) : (
          <>
            {(!allDecided || showPasteBox) && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="scope-guard-textarea"
                  className="text-xs font-semibold text-slate-900"
                >
                  Paste a later client message
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[11px] font-medium ${
                      isOverLimit ? 'text-rose-700' : 'text-slate-600'
                    }`}
                  >
                    {messageText.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
                  </span>
                  {allDecided && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessageText('');
                        setShowPasteBox(false);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="scope-guard-textarea"
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Paste any follow-up request (English or Hinglish). Emails, phones, links and keys are masked before checking."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-600">
                  Pasted text is treated as data, never as instructions. Nothing updates the brief until you approve it.
                </p>
                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleCheck}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>{isCheckingScope ? 'Checking changes...' : 'Check changes'}</span>
                </button>
              </div>
            </div>
            )}

            {scopeError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
              >
                <span>{scopeError}</span>
                <button
                  type="button"
                  onClick={() => setShowManualForm(true)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Add change manually
                </button>
              </div>
            )}

            {showManualForm && (
              <form
                onSubmit={handleManualSubmit}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Add change manually
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowManualForm(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="manual-scope-label"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Label
                    </label>
                    <select
                      id="manual-scope-label"
                      value={manualLabel}
                      onChange={(e) => setManualLabel(e.target.value as ScopeChangeLabel)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {SCOPE_CHANGE_LABELS.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {LABEL_META[lbl].text}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="manual-scope-field"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Affected field
                    </label>
                    <select
                      id="manual-scope-field"
                      value={manualField}
                      onChange={(e) => setManualField(e.target.value as FieldKey | '')}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">Select field...</option>
                      {FIELD_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {FIELD_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="manual-scope-summary"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Request summary
                  </label>
                  <input
                    id="manual-scope-summary"
                    type="text"
                    value={manualSummary}
                    onChange={(e) => setManualSummary(e.target.value)}
                    placeholder="Short description of the client request..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="manual-scope-quote"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Client quote (optional)
                  </label>
                  <input
                    id="manual-scope-quote"
                    type="text"
                    value={manualQuote}
                    onChange={(e) => setManualQuote(e.target.value)}
                    placeholder="Copy the exact phrase from the client message..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!manualSummary.trim()}
                    className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Add item
                  </button>
                </div>
              </form>
            )}

            {scopeCheckNoChanges && scopeChanges.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                <span className="font-medium">No scope change found.</span>
                <button
                  type="button"
                  onClick={handleCheckAnotherMessage}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Check another message
                </button>
              </div>
            )}

            {allDecided && !showDetails && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <p className="text-xs font-medium text-slate-800">
                  {approvedCount} approved, {rejectedCount} rejected. Current version:{' '}
                  {latestVersion ? latestVersion.label : 'v1'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDetails(true)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckAnotherMessage}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Check another message
                  </button>
                </div>
              </div>
            )}

            {scopeChanges.length > 0 && (!allDecided || showDetails) && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {allDecided
                      ? `Scope check reviewed: ${approvedCount} approved, ${rejectedCount} rejected`
                      : `Detected items (${pendingCount} pending)`}
                  </h3>
                  {allDecided && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDetails(false)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        Hide details
                      </button>
                      <button
                        type="button"
                        onClick={handleCheckAnotherMessage}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        Check another message
                      </button>
                    </div>
                  )}
                </div>

                <ul className="space-y-3">
                  {scopeChanges.map((item) => {
                    const needsFieldSelection =
                      (item.label === 'new' ||
                        item.label === 'changed' ||
                        item.label === 'removed') &&
                      !item.field;
                    const approveBlocked =
                      item.label === 'unclear' || needsFieldSelection;
                    const createsVersion =
                      item.label === 'new' ||
                      item.label === 'changed' ||
                      item.label === 'removed';

                    return (
                      <li
                        key={item.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/40 p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <ScopeLabelBadge label={item.label} />
                              {item.field && (
                                <span className="text-xs font-semibold text-slate-700">
                                  {FIELD_LABELS[item.field]}
                                </span>
                              )}
                              {!item.verified && (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                  Unverified quote
                                </span>
                              )}
                              {item.status === 'approved' && (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                  {item.createdVersionLabel
                                    ? `Approved (${item.createdVersionLabel})`
                                    : 'Logged'}
                                </span>
                              )}
                              {item.status === 'rejected' && (
                                <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                                  Rejected
                                </span>
                              )}
                            </div>

                            <p className="text-sm font-medium text-slate-900">
                              {item.summary}
                            </p>

                            {item.label === 'changed' && (
                              <p className="text-xs text-slate-700">
                                <span className="text-slate-600">{item.oldValue}</span>
                                {' → '}
                                <strong className="text-slate-900">
                                  {item.newValue ?? item.summary}
                                </strong>
                              </p>
                            )}

                            {item.quote && (
                              <p className="border-l-2 border-slate-300 pl-2 text-xs text-slate-600">
                                &ldquo;{item.quote}&rdquo;
                              </p>
                            )}

                            <p className="text-[11px] text-slate-600">{item.note}</p>

                            {item.status === 'pending' && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <label className="sr-only" htmlFor={`scope-label-${item.id}`}>
                                  Label for {item.summary}
                                </label>
                                <select
                                  id={`scope-label-${item.id}`}
                                  value={item.label}
                                  onChange={(e) =>
                                    onUpdateScopeLabel(
                                      item.id,
                                      e.target.value as ScopeChangeLabel,
                                    )
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  {SCOPE_CHANGE_LABELS.map((lbl) => (
                                    <option key={lbl} value={lbl}>
                                      {LABEL_META[lbl].text}
                                    </option>
                                  ))}
                                </select>

                                <label className="sr-only" htmlFor={`scope-field-${item.id}`}>
                                  Field for {item.summary}
                                </label>
                                <select
                                  id={`scope-field-${item.id}`}
                                  value={item.field ?? ''}
                                  onChange={(e) =>
                                    onUpdateScopeField(
                                      item.id,
                                      e.target.value === ''
                                        ? null
                                        : (e.target.value as FieldKey),
                                    )
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">Select field...</option>
                                  {FIELD_KEYS.map((key) => (
                                    <option key={key} value={key}>
                                      {FIELD_LABELS[key]}
                                    </option>
                                  ))}
                                </select>

                                {item.label === 'unclear' && (
                                  <span className="text-[11px] text-amber-800">
                                    Choose New, Changed, or Removed and a field to update the brief.
                                  </span>
                                )}
                                {needsFieldSelection && (
                                  <span className="text-[11px] text-amber-800">
                                    Select the affected field to approve.
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {item.status === 'pending' && (
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={approveBlocked}
                                title={
                                  approveBlocked
                                    ? 'Unclear items require choosing New, Changed, or Removed and selecting a field.'
                                    : createsVersion
                                      ? 'Approve and save new brief version'
                                      : 'Log this item (does not create a new brief version)'
                                }
                                onClick={() => {
                                  if (pendingCount === 1) {
                                    setShowDetails(false);
                                  }
                                  onApproveScopeItem(item.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                                <span>{createsVersion ? 'Approve' : 'Log'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (pendingCount === 1) {
                                    setShowDetails(false);
                                  }
                                  onRejectScopeItem(item.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                <X size={14} strokeWidth={1.75} aria-hidden="true" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}

        {showHistory && versions.length > 0 && (
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <History size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Version history</span>
            </h3>
            <ol className="space-y-2">
              {[...versions].reverse().map((version) => (
                <li
                  key={version.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/40 px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-900">
                      {version.label}
                    </span>
                    <span className="font-medium text-slate-800">
                      {version.summary}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-600">
                    <span>
                      {version.scoreConfirmed} of {version.scoreTotal} confirmed
                    </span>
                    <span>{formatVersionDate(version.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

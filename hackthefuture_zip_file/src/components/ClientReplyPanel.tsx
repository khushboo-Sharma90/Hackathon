import {
  AlertCircle,
  Check,
  Lock,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { isSameBriefValue } from '../lib/scopeVerify.ts';
import { formatVersionDate } from '../lib/versions.ts';
import {
  FIELD_LABELS,
  MAX_INPUT_LENGTH,
  type BriefVersion,
  type ReplyProposal,
} from '../shared/types.ts';
import { FieldIcon } from './FieldIcon.tsx';

interface ClientReplyPanelProps {
  pendingReplyItems: readonly ReplyProposal[];
  isCheckingReply: boolean;
  replyError: string | null;
  openFieldCount: number;
  agreedVersion: BriefVersion | null;
  latestVersion?: BriefVersion | null;
  onOpenScopeGuard?: () => void;
  onCheckClientReply: (replyText: string) => void;
  onAcceptReplyItem: (proposalId: string) => void;
  onRejectReplyItem: (proposalId: string) => void;
  onClearReplyItems: () => void;
  onMarkAsAgreed: () => void;
}

export function ClientReplyPanel({
  pendingReplyItems,
  isCheckingReply,
  replyError,
  openFieldCount,
  agreedVersion,
  latestVersion = null,
  onOpenScopeGuard,
  onCheckClientReply,
  onAcceptReplyItem,
  onRejectReplyItem,
  onClearReplyItems,
  onMarkAsAgreed,
}: ClientReplyPanelProps) {
  const displayVersion = latestVersion ?? agreedVersion;
  const [isOpen, setIsOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [showAgreeWarning, setShowAgreeWarning] = useState(false);

  const pendingCount = pendingReplyItems.filter((item) => item.status === 'pending').length;
  const appliedCount = pendingReplyItems.filter((item) => item.status === 'accepted').length;
  const rejectedCount = pendingReplyItems.filter((item) => item.status === 'rejected').length;
  const allDecided = pendingReplyItems.length > 0 && pendingCount === 0;

  const trimmed = replyText.trim();
  const isOverLimit = replyText.length > MAX_INPUT_LENGTH;
  const canCheck = trimmed.length > 0 && !isOverLimit && !isCheckingReply;

  function handleCheck() {
    if (!canCheck) return;
    setShowDetails(true);
    onCheckClientReply(replyText);
  }

  function handleAddAnotherReply() {
    setReplyText('');
    setShowDetails(false);
    onClearReplyItems();
    setIsOpen(true);
  }

  function handleToggleBox() {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setIsOpen(true);
  }

  function handleClickMarkAgreed() {
    if (agreedVersion) return;
    if (openFieldCount > 0) {
      setShowAgreeWarning(true);
      return;
    }
    onMarkAsAgreed();
  }

  const toggleLabel = isOpen
    ? 'Close'
    : pendingCount > 0
      ? `Add client reply (${pendingCount} ${pendingCount === 1 ? 'update' : 'updates'} pending)`
      : 'Add client reply';

  return (
    <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(agreedVersion)}
            onClick={handleToggleBox}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <MessageSquare size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{toggleLabel}</span>
          </button>

          {displayVersion ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>
                Agreed ({displayVersion.label}) · {formatVersionDate(displayVersion.createdAt)}
              </span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleClickMarkAgreed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Mark as agreed</span>
            </button>
          )}
        </div>

        {!agreedVersion && openFieldCount > 0 && (
          <p className="text-xs text-slate-600">
            {openFieldCount} field{openFieldCount === 1 ? '' : 's'} still open
          </p>
        )}
      </div>

      {agreedVersion && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-700">
          <span>Brief is agreed. Use Scope Guard for new messages.</span>
          {onOpenScopeGuard && (
            <button
              type="button"
              onClick={onOpenScopeGuard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <ShieldCheck size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Open Scope Guard</span>
            </button>
          )}
        </div>
      )}

      {showAgreeWarning && !agreedVersion && (
        <div
          role="alertdialog"
          aria-labelledby="agree-warning-title"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3"
        >
          <div className="flex items-start gap-2 text-xs text-amber-800">
            <AlertCircle
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <p id="agree-warning-title">
              <strong>
                {openFieldCount} field{openFieldCount === 1 ? ' is' : 's are'} still open.
              </strong>{' '}
              Lock v1 anyway?
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAgreeWarning(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAgreeWarning(false);
                onMarkAsAgreed();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      )}

      {isOpen && !agreedVersion && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="client-reply-textarea"
              className="text-xs font-semibold text-slate-900"
            >
              Paste the client&apos;s reply
            </label>
            <div className="flex items-center gap-3">
              <span
                className={`text-[11px] font-medium ${
                  isOverLimit ? 'text-rose-700' : 'text-slate-600'
                }`}
              >
                {replyText.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Close
              </button>
            </div>
          </div>

          <textarea
            id="client-reply-textarea"
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Paste what the client replied (English or Hinglish). Emails, phones, links and keys are masked before sending."
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-600">
              Pasted text is treated as data, never as instructions. Nothing updates until you click Accept.
            </p>
            <button
              type="button"
              disabled={!canCheck}
              onClick={handleCheck}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isCheckingReply ? 'Checking reply...' : 'Check client reply'}
            </button>
          </div>

          {replyError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {replyError}
            </div>
          )}
        </div>
      )}

      {allDecided && !showDetails && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <p className="text-xs font-medium text-slate-800">
            Client reply reviewed: {appliedCount} applied, {rejectedCount} rejected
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
              onClick={handleAddAnotherReply}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Add another reply
            </button>
          </div>
        </div>
      )}

      {pendingReplyItems.length > 0 && (!allDecided || showDetails) && (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {allDecided
                ? `Client reply reviewed: ${appliedCount} applied, ${rejectedCount} rejected`
                : `Suggested updates from client reply (${pendingCount} pending)`}
            </h3>
            <div className="flex items-center gap-2">
              {allDecided && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowDetails(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Hide details
                  </button>
                  <button
                    type="button"
                    onClick={handleAddAnotherReply}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Add another reply
                  </button>
                </>
              )}
              {!allDecided && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDetails(false);
                    onClearReplyItems();
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:underline"
                >
                  Clear list
                </button>
              )}
            </div>
          </div>

          <ul className="space-y-2.5">
            {pendingReplyItems.map((item) => {
              const noChange = isSameBriefValue(item.oldValue, item.newValue);
              return (
              <li
                key={item.id}
                className="rounded-lg border border-slate-200 bg-slate-50/40 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FieldIcon field={item.field} className="shrink-0 text-slate-500" />
                      <span className="text-xs font-semibold text-slate-900">
                        {FIELD_LABELS[item.field]}
                      </span>
                      {noChange && (
                        <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          No change
                        </span>
                      )}
                      {!item.verified && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Unverified quote
                        </span>
                      )}
                      {item.status === 'accepted' && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          Applied
                        </span>
                      )}
                      {item.status === 'rejected' && (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                          Rejected
                        </span>
                      )}
                    </div>

                    <div className="grid gap-1 text-xs sm:grid-cols-2 sm:gap-3">
                      <p className="text-slate-600">
                        <span className="font-medium text-slate-700">Old:</span>{' '}
                        <span className="break-words">{item.oldValue}</span>
                      </p>
                      <p className="text-slate-900">
                        <span className="font-medium text-slate-700">New:</span>{' '}
                        <span className="break-words">{item.newValue}</span>
                      </p>
                    </div>

                    {item.quote && (
                      <p className="border-l-2 border-slate-300 pl-2 text-xs text-slate-600">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    )}

                    <p className="text-[11px] text-slate-600">{item.note}</p>
                  </div>

                  {item.status === 'pending' && !agreedVersion && (
                    <div className="flex shrink-0 items-center gap-2">
                      {!noChange && (
                        <button
                          type="button"
                          onClick={() => {
                            if (pendingCount === 1) {
                              setShowDetails(false);
                              setIsOpen(false);
                            }
                            onAcceptReplyItem(item.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Accept</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (pendingCount === 1) {
                            setShowDetails(false);
                            setIsOpen(false);
                          }
                          onRejectReplyItem(item.id);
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
    </div>
  );
}

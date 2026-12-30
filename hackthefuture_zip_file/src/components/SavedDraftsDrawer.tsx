import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { calculateScore } from '../lib/score.ts';
import type { SavedDraft } from '../lib/storage.ts';
import { FolderIcon, TrashIcon, XIcon } from './Icons.tsx';
import { useToast } from './Toast.tsx';

interface SavedDraftsDrawerProps {
  isOpen: boolean;
  drafts: SavedDraft[];
  activeDraftId: string | null;
  storageError: string | null;
  onClose: () => void;
  onOpenDraft: (draft: SavedDraft) => void;
  onDeleteDraft: (draftId: string) => void;
  onDeleteAll: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SavedDraftsDrawer({
  isOpen,
  drafts,
  activeDraftId,
  storageError,
  onClose,
  onOpenDraft,
  onDeleteDraft,
  onDeleteAll,
}: SavedDraftsDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId(null);
      setConfirmDeleteAll(false);
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="saved-drafts-title"
            className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white/95 shadow-[-24px_0_60px_-15px_rgb(15_23_42/0.18)] backdrop-blur-xl"
          >
            <div className="surface-header flex items-center justify-between py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                  <FolderIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2 id="saved-drafts-title" className="font-display text-base font-bold text-slate-900">
                    Saved Drafts
                  </h2>
                  <p className="text-xs text-slate-500">
                    Stored locally in your browser&apos;s storage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close saved drafts"
                className="btn btn-ghost btn-sm px-2"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {storageError && (
                <p
                  role="alert"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
                >
                  {storageError}
                </p>
              )}

              {drafts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-slate-800">No saved drafts yet</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Analyzed messages are automatically saved here so you can reopen or edit them
                    without making another AI call.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {drafts.map((draft) => {
                    const score = calculateScore(draft.session.analysis.points);
                    const isActive = draft.id === activeDraftId;
                    const isConfirming = confirmDeleteId === draft.id;
                    const snippet = draft.session.originalText.trim().slice(0, 110);

                    return (
                      <li
                        key={draft.id}
                        className={`rounded-2xl border p-4 transition-all ${
                          isActive
                            ? 'border-indigo-300 bg-indigo-50/50 shadow-xs'
                            : 'border-slate-200/85 bg-white hover:border-slate-300 hover:shadow-xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-slate-900">
                              {draft.session.analysis.projectTitle || 'Untitled brief'}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                              Updated {formatDate(draft.updatedAt)} &middot; {score.label}
                              {draft.session.isFallback ? ' · Local fallback' : ''}
                            </p>
                          </div>
                          {isActive && (
                            <span className="chip shrink-0 border-indigo-200 bg-indigo-100/80 px-2 text-[10px] font-semibold text-indigo-700">
                              Active
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {snippet}
                          {draft.session.originalText.length > 110 ? '…' : ''}
                        </p>

                        <div className="mt-3.5 flex items-center justify-end gap-2">
                          {isConfirming ? (
                            <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5">
                              <span className="text-[11px] font-semibold text-rose-800">
                                Delete this draft?
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="btn btn-ghost btn-sm h-7 px-2 text-[11px]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteDraft(draft.id);
                                    setConfirmDeleteId(null);
                                    showToast('Draft deleted', 'info');
                                  }}
                                  className="btn btn-sm h-7 bg-rose-600 px-2.5 text-[11px] text-white hover:bg-rose-700"
                                >
                                  Confirm
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(draft.id)}
                                className="btn btn-danger btn-sm"
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenDraft(draft)}
                                className="btn btn-primary btn-sm"
                              >
                                Open draft
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {drafts.length > 0 && (
              <div className="border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5">
                {confirmDeleteAll ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-700">
                      Delete all {drafts.length} drafts?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAll(false)}
                        className="btn btn-secondary btn-sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAll();
                          setConfirmDeleteAll(false);
                          showToast('All drafts deleted', 'info');
                        }}
                        className="btn btn-sm bg-rose-600 text-white hover:bg-rose-700"
                      >
                        Confirm delete all
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      {drafts.length} draft{drafts.length === 1 ? '' : 's'} saved
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAll(true)}
                      className="btn btn-danger-outline btn-sm"
                    >
                      Delete all
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { Copy, MessageSquareText, Sparkles, Undo2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  formatDateChoice,
  getClarifyOptionsForField,
  getClientChoiceForField,
  type ClarifyOption,
} from '../lib/clarify.ts';
import {
  MAX_TOTAL_QUESTIONS,
  QUESTION_LIMIT_MESSAGE,
} from '../lib/suggestQuestions.ts';
import {
  FIELD_KEYS,
  FIELD_LABELS,
  type BriefVersion,
  type FieldKey,
  type Point,
  type Question,
  type ReplyProposal,
  type SessionConflict,
  type SuggestedQuestion,
} from '../shared/types.ts';
import { ClientReplyPanel } from './ClientReplyPanel.tsx';
import { FieldIcon } from './FieldIcon.tsx';

interface QuestionListProps {
  questions: Question[];
  points: Point[];
  conflicts?: readonly SessionConflict[];
  pendingReplyItems?: readonly ReplyProposal[];
  isCheckingReply?: boolean;
  replyError?: string | null;
  openFieldCount?: number;
  agreedVersion?: BriefVersion | null;
  latestVersion?: BriefVersion | null;
  suggestedQuestions?: readonly SuggestedQuestion[];
  isSuggestingQuestions?: boolean;
  suggestError?: string | null;
  onOpenScopeGuard?: () => void;
  onSuggestQuestions?: () => void;
  onAddSuggestedQuestion?: (suggestion: SuggestedQuestion) => void;
  onDismissSuggestedQuestion?: (id: string) => void;
  onUpdateText: (index: number, text: string) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: 'up' | 'down') => void;
  onAdd: (field: FieldKey, text: string) => void;
  onOpenCopyModal: () => void;
  onConfirmClientChoice: (field: FieldKey, value: string) => void;
  onUndoClientChoice: (field: FieldKey) => void;
  onCheckClientReply?: (replyText: string) => void;
  onAcceptReplyItem?: (proposalId: string) => void;
  onRejectReplyItem?: (proposalId: string) => void;
  onClearReplyItems?: () => void;
  onMarkAsAgreed?: () => void;
}

const MAX_QUESTIONS = MAX_TOTAL_QUESTIONS;

function StyleCardPreview({ variant }: { variant: 'minimal' | 'bold' | 'corporate' }) {
  if (variant === 'minimal') {
    return (
      <div
        aria-hidden="true"
        className="mb-2.5 flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200 bg-white p-3"
      >
        <div className="flex items-center justify-between">
          <span className="h-1.5 w-8 rounded-full bg-slate-300" />
          <span className="h-1.5 w-10 rounded-full bg-slate-200" />
        </div>
        <div className="space-y-1.5">
          <span className="block text-xs font-light tracking-wide text-slate-800">
            Simple &amp; airy
          </span>
          <span className="block h-1 w-16 rounded-full bg-slate-200" />
        </div>
      </div>
    );
  }

  if (variant === 'bold') {
    return (
      <div
        aria-hidden="true"
        className="mb-2.5 flex h-24 w-full flex-col justify-between rounded-lg border border-indigo-700 bg-indigo-600 p-3 text-white"
      >
        <div className="flex items-center justify-between">
          <span className="h-2 w-6 rounded-sm bg-amber-300" />
          <span className="h-1.5 w-8 rounded-full bg-indigo-300" />
        </div>
        <div className="space-y-1">
          <span className="block text-base font-extrabold leading-none tracking-tight">
            BIG TYPE
          </span>
          <span className="block h-1.5 w-14 rounded-sm bg-amber-300" />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mb-2.5 flex h-24 w-full flex-col justify-between overflow-hidden rounded-lg border border-slate-300 bg-slate-100"
    >
      <div className="flex items-center justify-between bg-slate-700 px-2.5 py-1.5">
        <span className="h-1.5 w-10 rounded-sm bg-slate-200" />
        <span className="h-1.5 w-6 rounded-sm bg-slate-400" />
      </div>
      <div className="grid flex-1 grid-cols-3 gap-1.5 p-2">
        <div className="rounded-sm border border-slate-300 bg-white" />
        <div className="rounded-sm border border-slate-300 bg-white" />
        <div className="rounded-sm border border-slate-300 bg-white" />
      </div>
    </div>
  );
}

export function QuestionList({
  questions,
  points,
  conflicts = [],
  pendingReplyItems = [],
  isCheckingReply = false,
  replyError = null,
  openFieldCount = 0,
  agreedVersion = null,
  latestVersion = null,
  suggestedQuestions = [],
  isSuggestingQuestions = false,
  suggestError = null,
  onOpenScopeGuard,
  onSuggestQuestions,
  onAddSuggestedQuestion,
  onDismissSuggestedQuestion,
  onUpdateText,
  onRemove,
  onMove,
  onAdd,
  onOpenCopyModal,
  onConfirmClientChoice,
  onUndoClientChoice,
  onCheckClientReply,
  onAcceptReplyItem,
  onRejectReplyItem,
  onClearReplyItems,
  onMarkAsAgreed,
}: QuestionListProps) {
  const [newField, setNewField] = useState<FieldKey>('timeline');
  const [newText, setNewText] = useState('');
  const [selectedOptions, setSelectedOptions] = useState<Partial<Record<FieldKey, string>>>({});
  const [otherInputs, setOtherInputs] = useState<Partial<Record<FieldKey, string>>>({});
  const [dateInputs, setDateInputs] = useState<Partial<Record<FieldKey, string>>>({});

  const sorted = [...questions]
    .map((question, originalIndex) => ({ question, originalIndex }))
    .sort((a, b) => a.question.priority - b.question.priority);

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed || questions.length >= MAX_QUESTIONS) return;
    onAdd(newField, trimmed);
    setNewText('');
  }

  function clearDraftSelection(field: FieldKey) {
    setSelectedOptions((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setOtherInputs((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setDateInputs((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function renderOptionButton(
    field: FieldKey,
    option: ClarifyOption,
    isSelected: boolean,
    isStyleCard: boolean,
  ) {
    if (isStyleCard && option.cardVariant) {
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={isSelected}
          onClick={() =>
            setSelectedOptions((prev) => ({ ...prev, [field]: option.value }))
          }
          className={`flex min-w-0 flex-col rounded-lg border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
            isSelected
              ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
              : 'border-slate-200 bg-white hover:border-slate-400'
          }`}
        >
          <StyleCardPreview variant={option.cardVariant} />
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-bold ${
                isSelected ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-800'
              }`}
            >
              {option.letter}
            </span>
            <span className="min-w-0 break-words text-sm font-semibold text-slate-900">
              {option.label}
            </span>
          </div>
          {option.description && (
            <span className="mt-1 break-words text-xs leading-snug text-slate-600">
              {option.description}
            </span>
          )}
        </button>
      );
    }

    return (
      <button
        key={option.value}
        type="button"
        aria-pressed={isSelected}
        onClick={() =>
          setSelectedOptions((prev) => ({ ...prev, [field]: option.value }))
        }
        className={`flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
          isSelected
            ? 'border-slate-900 bg-slate-900 text-white'
            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
        }`}
      >
        <span
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-bold ${
            isSelected ? 'bg-white text-slate-900' : 'bg-slate-200 text-slate-700'
          }`}
        >
          {option.letter}
        </span>
        <span className="min-w-0 break-words">{option.label}</span>
      </button>
    );
  }

  return (
    <section
      aria-labelledby="questions-heading"
      className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div>
          <h2
            id="questions-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900"
          >
            <MessageSquareText
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-slate-600"
            />
            <span>Client questions ({questions.length}/{MAX_QUESTIONS})</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Short, prioritised questions for open points. Nothing is sent automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCopyModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Copy questions</span>
        </button>
      </div>

      <div className="space-y-3 p-4">
        {sorted.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-center text-xs font-medium text-slate-600">
            No open questions
          </p>
        ) : (
          <ol className="space-y-3">
            {sorted.map(({ question, originalIndex }, displayIndex) => {
              const spec = getClarifyOptionsForField(question.field, points, conflicts);
              const chosenPoint = getClientChoiceForField(question.field, points);
              const selectedValue = selectedOptions[question.field] ?? '';
              const otherText = otherInputs[question.field] ?? '';
              const dateIso = dateInputs[question.field] ?? '';
              const formattedDate = dateIso ? formatDateChoice(dateIso) : null;

              const isOtherSelected =
                spec?.kind === 'simple' && selectedValue === 'Other';

              let valueToConfirm: string | null = null;
              if (spec?.kind === 'date') {
                valueToConfirm = formattedDate;
              } else if (isOtherSelected) {
                valueToConfirm = otherText.trim() || null;
              } else if (selectedValue) {
                valueToConfirm = selectedValue;
              }

              return (
                <li
                  key={`q-${originalIndex}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/40 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                        {displayIndex + 1}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        <FieldIcon field={question.field} className="shrink-0 text-slate-500" />
                        <span>{FIELD_LABELS[question.field]}</span>
                      </span>
                      {chosenPoint && (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          Chosen by client
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={displayIndex === 0}
                        onClick={() => onMove(originalIndex, 'up')}
                        aria-label="Move question up"
                        className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                      >
                        &uarr;
                      </button>
                      <button
                        type="button"
                        disabled={displayIndex === sorted.length - 1}
                        onClick={() => onMove(originalIndex, 'down')}
                        aria-label="Move question down"
                        className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                      >
                        &darr;
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(originalIndex)}
                        aria-label="Remove question"
                        className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <label htmlFor={`question-input-${originalIndex}`} className="sr-only">
                    Question {displayIndex + 1}
                  </label>
                  <input
                    id={`question-input-${originalIndex}`}
                    type="text"
                    value={question.text}
                    onChange={(e) => onUpdateText(originalIndex, e.target.value)}
                    className="mt-2 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />

                  {chosenPoint ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                      <div className="min-w-0 text-xs text-emerald-900">
                        <span className="font-semibold">Recorded client choice:</span>{' '}
                        <span className="break-words">{chosenPoint.value}</span>
                        {chosenPoint.quote && (
                          <span className="ml-2 text-emerald-800/80">
                            (original quote: &ldquo;{chosenPoint.quote}&rdquo;)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearDraftSelection(question.field);
                          onUndoClientChoice(question.field);
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                      >
                        <Undo2 size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Undo</span>
                      </button>
                    </div>
                  ) : (
                    spec && (
                      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                        <p className="text-xs font-medium text-slate-700">
                          {spec.isConflict
                            ? `Conflict in client message (${spec.matchedQuote}). Record which one the client confirmed:`
                            : spec.kind === 'date'
                              ? `Client wrote "${spec.matchedQuote}". Record the exact target date once confirmed:`
                              : `Client wrote "${spec.matchedQuote}". Record which option the client chose:`}
                        </p>

                        {spec.kind === 'date' ? (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <label
                              htmlFor={`clarify-date-${originalIndex}`}
                              className="sr-only"
                            >
                              Exact deadline date for {FIELD_LABELS[question.field]}
                            </label>
                            <input
                              id={`clarify-date-${originalIndex}`}
                              type="date"
                              value={dateIso}
                              onChange={(e) =>
                                setDateInputs((prev) => ({
                                  ...prev,
                                  [question.field]: e.target.value,
                                }))
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                            />
                            {formattedDate && (
                              <span className="text-xs text-slate-600">
                                Will save as <strong className="text-slate-900">{formattedDate}</strong>
                              </span>
                            )}
                          </div>
                        ) : (
                          <>
                            <div
                              className={`mt-2.5 grid gap-2.5 ${
                                spec.kind === 'style'
                                  ? 'grid-cols-1 sm:grid-cols-3'
                                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                              }`}
                            >
                              {spec.options.map((opt) =>
                                renderOptionButton(
                                  question.field,
                                  opt,
                                  selectedValue === opt.value,
                                  spec.kind === 'style',
                                ),
                              )}
                            </div>

                            {isOtherSelected && (
                              <div className="mt-2.5">
                                <label
                                  htmlFor={`clarify-other-${originalIndex}`}
                                  className="block text-xs font-medium text-slate-600"
                                >
                                  Client&apos;s answer for Other
                                </label>
                                <input
                                  id={`clarify-other-${originalIndex}`}
                                  type="text"
                                  value={otherText}
                                  onChange={(e) =>
                                    setOtherInputs((prev) => ({
                                      ...prev,
                                      [question.field]: e.target.value,
                                    }))
                                  }
                                  placeholder="Type what the client specified..."
                                  className="mt-1 w-full max-w-md rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                                />
                              </div>
                            )}
                          </>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={!valueToConfirm}
                            onClick={() => {
                              if (!valueToConfirm) return;
                              onConfirmClientChoice(question.field, valueToConfirm);
                              clearDraftSelection(question.field);
                            }}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                          >
                            Confirm client choice
                          </button>
                          <span className="text-[11px] text-slate-500">
                            Field stays &ldquo;To be confirmed&rdquo; until you confirm.
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {questions.length < MAX_QUESTIONS && (
          <form onSubmit={handleAdd} className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex flex-wrap gap-2">
              <label htmlFor="new-question-field" className="sr-only">
                Question field
              </label>
              <select
                id="new-question-field"
                value={newField}
                onChange={(e) => setNewField(e.target.value as FieldKey)}
                className="max-w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                {FIELD_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {FIELD_LABELS[key]}
                  </option>
                ))}
              </select>

              <label htmlFor="new-question-text" className="sr-only">
                Add a client question
              </label>
              <input
                id="new-question-text"
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Add a question for the client..."
                className="flex-1 min-w-[160px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />

              <button
                type="submit"
                disabled={!newText.trim()}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {onSuggestQuestions && (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSuggestingQuestions}
                onClick={onSuggestQuestions}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {isSuggestingQuestions ? 'Suggesting...' : 'Suggest questions'}
                </span>
              </button>
              {questions.length >= MAX_QUESTIONS && (
                <span className="text-xs font-medium text-amber-800">
                  {QUESTION_LIMIT_MESSAGE}
                </span>
              )}
            </div>

            {suggestError && (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {suggestError}
              </p>
            )}

            {suggestedQuestions.length > 0 && (
              <ul className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                {suggestedQuestions.map((suggestion) => (
                  <li
                    key={suggestion.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        <FieldIcon field={suggestion.field} className="shrink-0 text-slate-500" />
                        <span>{FIELD_LABELS[suggestion.field]}</span>
                      </span>
                      <p className="text-sm text-slate-900">{suggestion.text}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {onAddSuggestedQuestion && (
                        <button
                          type="button"
                          onClick={() => onAddSuggestedQuestion(suggestion)}
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          Add
                        </button>
                      )}
                      {onDismissSuggestedQuestion && (
                        <button
                          type="button"
                          onClick={() => onDismissSuggestedQuestion(suggestion.id)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          Dismiss
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {onCheckClientReply &&
          onAcceptReplyItem &&
          onRejectReplyItem &&
          onClearReplyItems &&
          onMarkAsAgreed && (
            <ClientReplyPanel
              pendingReplyItems={pendingReplyItems}
              isCheckingReply={isCheckingReply}
              replyError={replyError}
              openFieldCount={openFieldCount}
              agreedVersion={agreedVersion}
              latestVersion={latestVersion}
              onOpenScopeGuard={onOpenScopeGuard}
              onCheckClientReply={onCheckClientReply}
              onAcceptReplyItem={onAcceptReplyItem}
              onRejectReplyItem={onRejectReplyItem}
              onClearReplyItems={onClearReplyItems}
              onMarkAsAgreed={onMarkAsAgreed}
            />
          )}
      </div>
    </section>
  );
}

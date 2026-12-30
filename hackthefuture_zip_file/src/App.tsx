import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { SavedDraftsDrawer } from './components/SavedDraftsDrawer.tsx';
import { ToastProvider } from './components/Toast.tsx';
import { buildLocalFallbackAnalysis } from './lib/brief.ts';
import { detectConflicts, type Conflict } from './lib/conflicts.ts';
import { verifyAnalysis } from './lib/grounding.ts';
import { maskSensitiveData } from './lib/mask.ts';
import { formatScopeActionMessage } from './lib/scopeFeedback.ts';
import {
  filterSuggestedQuestions,
  isDuplicateQuestion,
  MAX_TOTAL_QUESTIONS,
  QUESTION_LIMIT_MESSAGE,
} from './lib/suggestQuestions.ts';
import {
  canCreateVersionFromScopeChange,
  isSameBriefValue,
  verifyReplyProposals,
  verifyScopeChanges,
} from './lib/scopeVerify.ts';
import {
  createDraftId,
  deleteAllDrafts,
  deleteDraft,
  loadDrafts,
  upsertDraft,
  type SavedDraft,
} from './lib/storage.ts';
import {
  applyReplyProposal,
  applyScopeChange,
  cloneVersionPoints,
  createBriefVersion,
  getDisplayValueForField,
  getLatestVersion,
} from './lib/versions.ts';
import { About } from './pages/About.tsx';
import { Home } from './pages/Home.tsx';
import { Review } from './pages/Review.tsx';
import {
  aiAnalysisSchema,
  aiReplyCheckResponseSchema,
  aiScopeCheckResponseSchema,
  aiSuggestQuestionsResponseSchema,
  apiErrorResponseSchema,
} from './shared/schema.ts';
import {
  FIELD_KEYS,
  type FieldKey,
  type Point,
  type Question,
  type ReviewSession,
  type ScopeChangeLabel,
  type SessionConflict,
  type Status,
  type SuggestedQuestion,
} from './shared/types.ts';
import { getFieldStatus } from './lib/score.ts';

function toSessionConflicts(conflicts: readonly Conflict[]): SessionConflict[] {
  return conflicts.map((c) => ({
    field: c.field,
    kind: c.kind,
    label: c.label,
    quotes: [...c.quotes],
    message: c.message,
    resolved: false,
  }));
}

function activeConflictMessages(conflicts: readonly SessionConflict[]): string[] {
  return conflicts.filter((c) => !c.resolved).map((c) => c.message);
}

function App() {
  const navigate = useNavigate();
  const [inputText, setInputText] = useState('');
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftsState, setDraftsState] = useState<{
    drafts: SavedDraft[];
    error: string | null;
  }>(() => loadDrafts());
  const [isDraftsOpen, setIsDraftsOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCheckingReply, setIsCheckingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isCheckingScope, setIsCheckingScope] = useState(false);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [scopeFeedback, setScopeFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isScopeGuardOpen, setIsScopeGuardOpen] = useState(false);
  const [highlightedField, setHighlightedField] = useState<FieldKey | null>(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState<SuggestedQuestion[]>([]);
  const [isSuggestingQuestions, setIsSuggestingQuestions] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedField) return;
    const timer = setTimeout(() => {
      setHighlightedField(null);
    }, 2500);
    return () => clearTimeout(timer);
  }, [highlightedField]);

  useEffect(() => {
    if (!scopeFeedback || scopeFeedback.kind !== 'success') return;
    const timer = setTimeout(() => {
      setScopeFeedback(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [scopeFeedback]);

  function persistSession(draftId: string, nextSession: ReviewSession): string | null {
    const draft: SavedDraft = {
      id: draftId,
      updatedAt: new Date().toISOString(),
      session: nextSession,
    };
    const result = upsertDraft(draftsState.drafts, draft);
    setDraftsState(result);
    return result.error;
  }

  function commitSession(nextSession: ReviewSession, existingId?: string | null): string | null {
    const draftId = existingId ?? createDraftId();
    setActiveDraftId(draftId);
    setSession(nextSession);
    return persistSession(draftId, nextSession);
  }

  function updateSession(updater: (prev: ReviewSession) => ReviewSession): string | null {
    if (!session) return 'No active session to save.';
    const next = updater(session);
    const draftId = activeDraftId ?? createDraftId();
    if (!activeDraftId) {
      setActiveDraftId(draftId);
    }
    setSession(next);
    return persistSession(draftId, next);
  }

  function buildFallbackSession(rawText: string, reason: string): ReviewSession {
    const masked = maskSensitiveData(rawText);
    const localAnalysis = buildLocalFallbackAnalysis(
      masked.maskedText,
      masked.offsetMap,
    );
    const checked = detectConflicts(
      masked.maskedText,
      masked.offsetMap,
      localAnalysis.points,
    );

    const sessionConflicts = toSessionConflicts(checked.conflicts);
    return {
      originalText: rawText,
      maskedText: masked.maskedText,
      maskCounts: masked.counts,
      analysis: {
        ...localAnalysis,
        points: checked.points,
      },
      conflictMessages: activeConflictMessages(sessionConflicts),
      conflicts: sessionConflicts,
      isFallback: true,
      fallbackReason: reason,
    };
  }

  async function handleAnalyze(rawText: string, reuseDraftId?: string | null) {
    setInputText(rawText);
    setErrorMessage(null);
    setIsAnalyzing(true);

    try {
      const masked = maskSensitiveData(rawText);
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: masked.maskedText }),
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const parsedError = apiErrorResponseSchema.safeParse(payload);
        const reason = parsedError.success
          ? parsedError.data.error.message
          : 'The AI service did not respond successfully.';
        commitSession(buildFallbackSession(rawText, reason), reuseDraftId);
        navigate('/review');
        return;
      }

      const validated = aiAnalysisSchema.safeParse(payload);
      if (!validated.success) {
        commitSession(
          buildFallbackSession(
            rawText,
            'The AI response did not match the expected format.',
          ),
          reuseDraftId,
        );
        navigate('/review');
        return;
      }

      const verified = verifyAnalysis(
        validated.data,
        masked.maskedText,
        masked.offsetMap,
      );
      const checked = detectConflicts(
        masked.maskedText,
        masked.offsetMap,
        verified.points,
      );

      const sessionConflicts = toSessionConflicts(checked.conflicts);
      commitSession(
        {
          originalText: rawText,
          maskedText: masked.maskedText,
          maskCounts: masked.counts,
          analysis: {
            ...verified,
            points: checked.points,
          },
          conflictMessages: activeConflictMessages(sessionConflicts),
          conflicts: sessionConflicts,
          isFallback: false,
        },
        reuseDraftId,
      );

      navigate('/review');
    } catch {
      commitSession(
        buildFallbackSession(rawText, 'Could not reach /api/analyze.'),
        reuseDraftId,
      );
      navigate('/review');
    } finally {
      setIsAnalyzing(false);
    }
  }

  function updatePoints(updater: (points: Point[]) => Point[]) {
    updateSession((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        points: updater(prev.analysis.points),
      },
    }));
  }

  function updateQuestions(updater: (questions: Question[]) => Question[]) {
    updateSession((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        questions: updater(prev.analysis.questions),
      },
    }));
  }

  function normalizePriorities(questions: Question[]): Question[] {
    return questions.map((q, i) => ({ ...q, priority: i + 1 }));
  }

  function isAgreedSession(s: ReviewSession | null): boolean {
    return Boolean(s?.agreedVersionId);
  }

  function handleUpdatePointStatus(index: number, status: Status) {
    if (isAgreedSession(session)) return;
    updatePoints((points) =>
      points.map((point, i) => {
        if (i !== index) return point;
        return {
          ...point,
          status,
          value: status === 'confirmed' ? point.value : null,
          quote: status === 'missing' ? null : point.quote,
          span: status === 'missing' ? null : point.span,
          editedByUser: true,
          chosenByClient: undefined,
          previousSnapshot: undefined,
        };
      }),
    );
  }

  function handleUpdatePointValue(index: number, value: string) {
    if (isAgreedSession(session)) return;
    updatePoints((points) =>
      points.map((point, i) => {
        if (i !== index) return point;
        const hasText = value.trim().length > 0;
        return {
          ...point,
          value: hasText ? value : null,
          status: hasText
            ? 'confirmed'
            : point.status === 'confirmed'
              ? 'unclear'
              : point.status,
          editedByUser: true,
          chosenByClient: undefined,
          previousSnapshot: undefined,
        };
      }),
    );
  }

  function handleConfirmClientChoice(field: FieldKey, value: string) {
    if (isAgreedSession(session)) return;
    const trimmed = value.trim();
    if (!trimmed) return;

    updateSession((prev) => {
      const targetIndex = prev.analysis.points.findIndex((p) => p.field === field);
      let nextPoints: Point[];

      if (targetIndex === -1) {
        nextPoints = [
          ...prev.analysis.points,
          {
            field,
            status: 'confirmed',
            value: trimmed,
            quote: null,
            note: 'Chosen by client',
            verified: false,
            span: null,
            editedByUser: false,
            chosenByClient: true,
            previousSnapshot: {
              status: 'missing',
              value: null,
              quote: null,
              span: null,
              note: 'Not mentioned',
              verified: false,
              editedByUser: false,
            },
          },
        ];
      } else {
        nextPoints = prev.analysis.points.map((point, i) => {
          if (i !== targetIndex) {
            return point.chosenByClient
              ? { ...point, chosenByClient: undefined, previousSnapshot: undefined }
              : point;
          }
          return {
            ...point,
            status: 'confirmed',
            value: trimmed,
            editedByUser: false,
            chosenByClient: true,
            previousSnapshot: {
              status: point.status,
              value: point.value,
              quote: point.quote,
              span: point.span,
              note: point.note,
              verified: point.verified,
              editedByUser: point.editedByUser,
            },
          };
        });
      }

      const nextConflicts = (prev.conflicts ?? []).map((conflict) =>
        conflict.field === field ? { ...conflict, resolved: true } : conflict,
      );

      return {
        ...prev,
        analysis: {
          ...prev.analysis,
          points: nextPoints,
        },
        conflicts: nextConflicts,
        conflictMessages:
          prev.conflicts !== undefined
            ? activeConflictMessages(nextConflicts)
            : prev.conflictMessages,
      };
    });
  }

  function handleUndoClientChoice(field: FieldKey) {
    if (isAgreedSession(session)) return;
    updateSession((prev) => {
      const nextPoints = prev.analysis.points.map((point) => {
        if (point.field !== field || !point.chosenByClient) return point;
        const snap = point.previousSnapshot;
        if (!snap) {
          return {
            ...point,
            chosenByClient: undefined,
            previousSnapshot: undefined,
          };
        }
        return {
          ...point,
          status: snap.status,
          value: snap.value,
          quote: snap.quote,
          span: snap.span,
          note: snap.note,
          verified: snap.verified,
          editedByUser: snap.editedByUser,
          chosenByClient: undefined,
          previousSnapshot: undefined,
        };
      });

      const nextConflicts = (prev.conflicts ?? []).map((conflict) =>
        conflict.field === field ? { ...conflict, resolved: false } : conflict,
      );

      return {
        ...prev,
        analysis: {
          ...prev.analysis,
          points: nextPoints,
        },
        conflicts: nextConflicts,
        conflictMessages:
          prev.conflicts !== undefined
            ? activeConflictMessages(nextConflicts)
            : prev.conflictMessages,
      };
    });
  }

  function handleUpdateTitle(title: string) {
    if (isAgreedSession(session)) return;
    updateSession((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        projectTitle: title,
      },
    }));
  }

  function handleUpdateFieldValue(field: FieldKey, value: string) {
    if (isAgreedSession(session)) return;
    updatePoints((points) => {
      const hasText = value.trim().length > 0;
      const firstIndex = points.findIndex((p) => p.field === field);
      if (firstIndex === -1) {
        return [
          ...points,
          {
            field,
            status: hasText ? 'confirmed' : 'missing',
            value: hasText ? value : null,
            quote: null,
            note: 'Added manually',
            verified: false,
            span: null,
            editedByUser: true,
          },
        ];
      }

      let updatedFirst = false;
      return points.map((point) => {
        if (point.field !== field) return point;
        if (!updatedFirst) {
          updatedFirst = true;
          return {
            ...point,
            status: hasText ? 'confirmed' : 'unclear',
            value: hasText ? value : null,
            editedByUser: true,
            chosenByClient: undefined,
            previousSnapshot: undefined,
          };
        }
        return !hasText && point.status === 'confirmed'
          ? {
              ...point,
              status: 'unclear',
              value: null,
              editedByUser: true,
              chosenByClient: undefined,
              previousSnapshot: undefined,
            }
          : point;
      });
    });
  }

  function handleAddDeliverable(value: string) {
    if (isAgreedSession(session)) return;
    updatePoints((points) => [
      ...points,
      {
        field: 'deliverables',
        status: 'confirmed',
        value,
        quote: null,
        note: 'Added by you',
        verified: false,
        span: null,
        editedByUser: true,
      },
    ]);
  }

  function handleRemoveDeliverable(index: number) {
    if (isAgreedSession(session)) return;
    updatePoints((points) => points.filter((_, i) => i !== index));
  }

  function handleUpdateQuestionText(index: number, text: string) {
    updateQuestions((questions) =>
      questions.map((q, i) => (i === index ? { ...q, text } : q)),
    );
  }

  function handleRemoveQuestion(index: number) {
    updateQuestions((questions) =>
      normalizePriorities(
        [...questions]
          .sort((a, b) => a.priority - b.priority)
          .filter((q) => q !== questions[index]),
      ),
    );
  }

  function handleMoveQuestion(index: number, direction: 'up' | 'down') {
    updateQuestions((questions) => {
      const target = questions[index];
      if (!target) return questions;
      const ordered = [...questions].sort((a, b) => a.priority - b.priority);
      const pos = ordered.indexOf(target);
      const swapPos = direction === 'up' ? pos - 1 : pos + 1;
      if (pos === -1 || swapPos < 0 || swapPos >= ordered.length) {
        return questions;
      }
      const next = [...ordered];
      const temp = next[pos]!;
      next[pos] = next[swapPos]!;
      next[swapPos] = temp;
      return normalizePriorities(next);
    });
  }

  function handleAddQuestion(field: FieldKey, text: string) {
    if (!session) return;
    if (session.analysis.questions.length >= MAX_TOTAL_QUESTIONS) {
      setSuggestError(QUESTION_LIMIT_MESSAGE);
      return;
    }
    if (isDuplicateQuestion(text, session.analysis.questions)) {
      return;
    }
    setSuggestError(null);
    updateQuestions((questions) => {
      if (questions.length >= MAX_TOTAL_QUESTIONS) return questions;
      return normalizePriorities([
        ...[...questions].sort((a, b) => a.priority - b.priority),
        { field, text, priority: questions.length + 1 },
      ]);
    });
  }

  function handleOpenDraft(draft: SavedDraft) {
    setActiveDraftId(draft.id);
    setInputText(draft.session.originalText);
    setSession(draft.session);
    setIsDraftsOpen(false);
    setIsScopeGuardOpen(false);
    setScopeFeedback(null);
    setHighlightedField(null);
    setSuggestedQuestions([]);
    setSuggestError(null);
    navigate('/review');
  }

  function handleDeleteDraft(draftId: string) {
    setDraftsState((prev) => deleteDraft(prev.drafts, draftId));
    if (draftId === activeDraftId) {
      setActiveDraftId(null);
    }
  }

  function handleDeleteAllDrafts() {
    setDraftsState(deleteAllDrafts());
    setActiveDraftId(null);
  }

  async function handleCheckClientReply(replyText: string) {
    if (!session || isAgreedSession(session)) return;
    setReplyError(null);
    setIsCheckingReply(true);

    try {
      const masked = maskSensitiveData(replyText);
      const currentBrief = FIELD_KEYS.map((field) => ({
        field,
        status: getFieldStatus(session.analysis.points, field),
        value: getDisplayValueForField(session.analysis.points, field),
      }));

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'reply_check',
          text: masked.maskedText,
          currentBrief,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const parsedError = apiErrorResponseSchema.safeParse(payload);
        setReplyError(
          parsedError.success
            ? `${parsedError.data.error.message} You can still edit the brief manually.`
            : 'Could not check client reply. You can still edit the brief manually.',
        );
        return;
      }

      const validated = aiReplyCheckResponseSchema.safeParse(payload);
      if (!validated.success) {
        setReplyError(
          'AI returned an unexpected format for the client reply. You can still edit the brief manually.',
        );
        return;
      }

      const verified = verifyReplyProposals(
        validated.data.proposals,
        masked.maskedText,
        session.analysis.points,
      );

      if (verified.length === 0) {
        setReplyError('No clear brief updates were found in this reply.');
        return;
      }

      updateSession((prev) => ({
        ...prev,
        pendingReplyItems: verified,
      }));
    } catch {
      setReplyError(
        'Could not reach /api/analyze. Check your connection or update the brief manually.',
      );
    } finally {
      setIsCheckingReply(false);
    }
  }

  function handleAcceptReplyItem(proposalId: string) {
    if (isAgreedSession(session)) return;
    updateSession((prev) => {
      const items = prev.pendingReplyItems ?? [];
      const target = items.find((item) => item.id === proposalId);
      if (
        !target ||
        target.status !== 'pending' ||
        isSameBriefValue(target.oldValue, target.newValue)
      ) {
        return prev;
      }

      const nextPoints = applyReplyProposal(prev.analysis.points, target);
      const nextItems = items.map((item) =>
        item.id === proposalId ? { ...item, status: 'accepted' as const } : item,
      );

      return {
        ...prev,
        analysis: {
          ...prev.analysis,
          points: nextPoints,
        },
        pendingReplyItems: nextItems,
      };
    });
  }

  function handleRejectReplyItem(proposalId: string) {
    updateSession((prev) => {
      const items = prev.pendingReplyItems ?? [];
      return {
        ...prev,
        pendingReplyItems: items.map((item) =>
          item.id === proposalId ? { ...item, status: 'rejected' as const } : item,
        ),
      };
    });
  }

  function handleClearReplyItems() {
    setReplyError(null);
    updateSession((prev) => ({
      ...prev,
      pendingReplyItems: [],
    }));
  }

  function handleMarkAsAgreed() {
    updateSession((prev) => {
      const existing = prev.versions ?? [];
      if (prev.agreedVersionId && existing.length > 0) {
        return prev;
      }
      const v1 = createBriefVersion(
        existing,
        prev.analysis,
        'agreed',
        'Initial agreed baseline brief',
      );
      return {
        ...prev,
        versions: [...existing, v1],
        agreedVersionId: v1.id,
      };
    });
  }

  async function handleCheckScopeChanges(message: string) {
    if (!session) return;
    setScopeError(null);
    setIsCheckingScope(true);

    try {
      const masked = maskSensitiveData(message);
      const currentBrief = FIELD_KEYS.map((field) => ({
        field,
        status: getFieldStatus(session.analysis.points, field),
        value: getDisplayValueForField(session.analysis.points, field),
      }));

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'scope_check',
          text: masked.maskedText,
          currentBrief,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const parsedError = apiErrorResponseSchema.safeParse(payload);
        setScopeError(
          parsedError.success
            ? `${parsedError.data.error.message} Use "Add change manually" to label items yourself.`
            : 'Could not check scope changes. Use "Add change manually" to label items yourself.',
        );
        return;
      }

      const validated = aiScopeCheckResponseSchema.safeParse(payload);
      if (!validated.success) {
        setScopeError(
          'AI returned an unexpected format. Use "Add change manually" to label items yourself.',
        );
        return;
      }

      const verified = verifyScopeChanges(
        validated.data.changes,
        masked.maskedText,
        session.analysis.points,
      );

      updateSession((prev) => ({
        ...prev,
        scopeChanges: verified,
        scopeCheckNoChanges: verified.length === 0,
      }));
    } catch {
      setScopeError(
        'Could not reach /api/analyze. Use "Add change manually" to label items yourself.',
      );
    } finally {
      setIsCheckingScope(false);
    }
  }

  function handleUpdateScopeLabel(id: string, label: ScopeChangeLabel) {
    updateSession((prev) => ({
      ...prev,
      scopeChanges: (prev.scopeChanges ?? []).map((item) =>
        item.id === id && item.status === 'pending' ? { ...item, label } : item,
      ),
    }));
  }

  function handleUpdateScopeField(id: string, field: FieldKey | null) {
    updateSession((prev) => ({
      ...prev,
      scopeChanges: (prev.scopeChanges ?? []).map((item) =>
        item.id === id && item.status === 'pending'
          ? {
              ...item,
              field,
              oldValue: field
                ? getDisplayValueForField(prev.analysis.points, field)
                : '—',
            }
          : item,
      ),
    }));
  }

  function handleApproveScopeItem(id: string) {
    if (!session) return;
    const items = session.scopeChanges ?? [];
    const target = items.find((item) => item.id === id);
    if (!target || target.status !== 'pending' || target.label === 'unclear') {
      return;
    }

    const willCreateVersion = canCreateVersionFromScopeChange(target);
    let createdVersionLabel: string | undefined;

    const saveError = updateSession((prev) => {
      const prevItems = prev.scopeChanges ?? [];
      const prevTarget = prevItems.find((item) => item.id === id);
      if (!prevTarget || prevTarget.status !== 'pending' || prevTarget.label === 'unclear') {
        return prev;
      }

      if (!willCreateVersion) {
        return {
          ...prev,
          scopeChanges: prevItems.map((item) =>
            item.id === id ? { ...item, status: 'approved' as const } : item,
          ),
        };
      }

      const nextPoints = applyScopeChange(prev.analysis.points, prevTarget);
      const nextAnalysis = { ...prev.analysis, points: nextPoints };
      const existingVersions = prev.versions ?? [];
      const nextVersion = createBriefVersion(
        existingVersions,
        nextAnalysis,
        'scope_change',
        prevTarget.summary,
      );
      createdVersionLabel = nextVersion.label;

      return {
        ...prev,
        analysis: nextAnalysis,
        versions: [...existingVersions, nextVersion],
        scopeChanges: prevItems.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'approved' as const,
                createdVersionLabel: nextVersion.label,
              }
            : item,
        ),
      };
    });

    if (saveError) {
      setScopeFeedback({
        kind: 'error',
        message: `Could not save change: ${saveError}`,
      });
      return;
    }

    if (willCreateVersion && target.field) {
      setHighlightedField(target.field);
    }

    setScopeFeedback({
      kind: 'success',
      message: formatScopeActionMessage('approve', target, createdVersionLabel),
    });
  }

  function handleRejectScopeItem(id: string) {
    if (!session) return;
    const target = (session.scopeChanges ?? []).find((item) => item.id === id);
    if (!target || target.status !== 'pending') return;

    const saveError = updateSession((prev) => ({
      ...prev,
      scopeChanges: (prev.scopeChanges ?? []).map((item) =>
        item.id === id && item.status === 'pending'
          ? { ...item, status: 'rejected' as const }
          : item,
      ),
    }));

    if (saveError) {
      setScopeFeedback({
        kind: 'error',
        message: `Could not save rejection: ${saveError}`,
      });
      return;
    }

    setScopeFeedback({
      kind: 'success',
      message: formatScopeActionMessage('reject', target),
    });
  }

  function handleAddManualScopeItem(input: {
    label: ScopeChangeLabel;
    field: FieldKey | null;
    summary: string;
    quote: string;
  }) {
    setScopeError(null);
    updateSession((prev) => {
      const existing = prev.scopeChanges ?? [];
      const newItem = {
        id: `manual-${Date.now()}-${existing.length}`,
        label: input.label,
        field: input.field,
        summary: input.summary,
        oldValue: input.field
          ? getDisplayValueForField(prev.analysis.points, input.field)
          : '—',
        newValue: input.summary,
        quote: input.quote || null,
        note: 'Added manually',
        verified: Boolean(input.quote),
        status: 'pending' as const,
      };
      return {
        ...prev,
        scopeChanges: [...existing, newItem],
        scopeCheckNoChanges: false,
      };
    });
  }

  function handleSaveDriftAsVersion() {
    if (!session) return;
    const existing = session.versions ?? [];
    const latest = getLatestVersion(existing);
    if (!latest) return;

    const newVersion = createBriefVersion(
      existing,
      session.analysis,
      'scope_change',
      `Saved changes made after ${latest.label}`,
    );

    const saveError = updateSession((prev) => ({
      ...prev,
      versions: [...(prev.versions ?? []), newVersion],
    }));

    if (saveError) {
      setScopeFeedback({
        kind: 'error',
        message: `Could not save ${newVersion.label}: ${saveError}`,
      });
      return;
    }

    setScopeFeedback({
      kind: 'success',
      message: `Current brief saved as ${newVersion.label}. ${latest.label} was not modified.`,
    });
  }

  function handleRestoreLatestVersion() {
    if (!session) return;
    const latest = getLatestVersion(session.versions);
    if (!latest) return;

    const saveError = updateSession((prev) => ({
      ...prev,
      analysis: {
        ...prev.analysis,
        projectTitle: latest.projectTitle,
        points: cloneVersionPoints(latest),
      },
    }));

    if (saveError) {
      setScopeFeedback({
        kind: 'error',
        message: `Could not restore ${latest.label}: ${saveError}`,
      });
      return;
    }

    setScopeFeedback({
      kind: 'success',
      message: `Brief restored to ${latest.label}.`,
    });
  }

  async function handleSuggestQuestions() {
    if (!session) return;
    setSuggestError(null);
    setIsSuggestingQuestions(true);

    try {
      const masked = maskSensitiveData(session.originalText);
      const currentBrief = FIELD_KEYS.map((field) => ({
        field,
        status: getFieldStatus(session.analysis.points, field),
        value: maskSensitiveData(
          getDisplayValueForField(session.analysis.points, field),
        ).maskedText,
      }));
      const existingQuestions = session.analysis.questions.map(
        (q) => maskSensitiveData(q.text).maskedText,
      );

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'suggest_questions',
          text: masked.maskedText,
          currentBrief,
          existingQuestions,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const parsedError = apiErrorResponseSchema.safeParse(payload);
        setSuggestError(
          parsedError.success
            ? parsedError.data.error.message
            : 'Could not suggest questions right now. Please try again.',
        );
        return;
      }

      const validated = aiSuggestQuestionsResponseSchema.safeParse(payload);
      if (!validated.success) {
        setSuggestError('AI returned an unexpected format. Please try again.');
        return;
      }

      const filtered = filterSuggestedQuestions(
        validated.data.questions,
        session.analysis.questions,
        session.analysis.points,
      );

      setSuggestedQuestions(filtered);
      if (filtered.length === 0) {
        setSuggestError('No new questions to suggest for the open fields.');
      }
    } catch {
      setSuggestError(
        'Could not reach /api/analyze. Check your connection and try again.',
      );
    } finally {
      setIsSuggestingQuestions(false);
    }
  }

  function handleAddSuggestedQuestion(suggestion: SuggestedQuestion) {
    if (!session) return;
    if (session.analysis.questions.length >= MAX_TOTAL_QUESTIONS) {
      setSuggestError(QUESTION_LIMIT_MESSAGE);
      return;
    }
    if (isDuplicateQuestion(suggestion.text, session.analysis.questions)) {
      setSuggestedQuestions((prev) => prev.filter((item) => item.id !== suggestion.id));
      return;
    }
    setSuggestError(null);
    updateQuestions((questions) => {
      if (questions.length >= MAX_TOTAL_QUESTIONS) return questions;
      return normalizePriorities([
        ...[...questions].sort((a, b) => a.priority - b.priority),
        {
          field: suggestion.field,
          text: suggestion.text,
          priority: questions.length + 1,
        },
      ]);
    });
    setSuggestedQuestions((prev) => prev.filter((item) => item.id !== suggestion.id));
  }

  function handleDismissSuggestedQuestion(id: string) {
    setSuggestedQuestions((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <ToastProvider>
      <Routes>
        <Route
          path="/"
          element={
            <Home
              initialText={inputText}
              isAnalyzing={isAnalyzing}
              errorMessage={errorMessage}
              draftCount={draftsState.drafts.length}
              onOpenDrafts={() => setIsDraftsOpen(true)}
              onAnalyze={(text) => {
                void handleAnalyze(text);
              }}
            />
          }
        />
        <Route
          path="/review"
          element={
            <Review
              session={session}
              isRetrying={isAnalyzing}
              isCheckingReply={isCheckingReply}
              replyError={replyError}
              isCheckingScope={isCheckingScope}
              scopeError={scopeError}
              scopeFeedback={scopeFeedback}
              isScopeGuardOpen={isScopeGuardOpen}
              highlightedField={highlightedField}
              suggestedQuestions={suggestedQuestions}
              isSuggestingQuestions={isSuggestingQuestions}
              suggestError={suggestError}
              onToggleScopeGuard={(open) => setIsScopeGuardOpen(open)}
              draftCount={draftsState.drafts.length}
              storageError={draftsState.error}
              onOpenDrafts={() => setIsDraftsOpen(true)}
              onRetry={() => {
                if (session) {
                  void handleAnalyze(session.originalText, activeDraftId);
                }
              }}
              onUpdatePointStatus={handleUpdatePointStatus}
              onUpdatePointValue={handleUpdatePointValue}
              onUpdateTitle={handleUpdateTitle}
              onUpdateFieldValue={handleUpdateFieldValue}
              onAddDeliverable={handleAddDeliverable}
              onRemoveDeliverable={handleRemoveDeliverable}
              onUpdateQuestionText={handleUpdateQuestionText}
              onRemoveQuestion={handleRemoveQuestion}
              onMoveQuestion={handleMoveQuestion}
              onAddQuestion={handleAddQuestion}
              onConfirmClientChoice={handleConfirmClientChoice}
              onUndoClientChoice={handleUndoClientChoice}
              onCheckClientReply={(text) => {
                void handleCheckClientReply(text);
              }}
              onAcceptReplyItem={handleAcceptReplyItem}
              onRejectReplyItem={handleRejectReplyItem}
              onClearReplyItems={handleClearReplyItems}
              onMarkAsAgreed={handleMarkAsAgreed}
              onCheckScopeChanges={(msg) => {
                void handleCheckScopeChanges(msg);
              }}
              onUpdateScopeLabel={handleUpdateScopeLabel}
              onUpdateScopeField={handleUpdateScopeField}
              onApproveScopeItem={handleApproveScopeItem}
              onRejectScopeItem={handleRejectScopeItem}
              onAddManualScopeItem={handleAddManualScopeItem}
              onSaveDriftAsVersion={handleSaveDriftAsVersion}
              onRestoreLatestVersion={handleRestoreLatestVersion}
              onSuggestQuestions={() => {
                void handleSuggestQuestions();
              }}
              onAddSuggestedQuestion={handleAddSuggestedQuestion}
              onDismissSuggestedQuestion={handleDismissSuggestedQuestion}
            />
          }
        />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <SavedDraftsDrawer
        isOpen={isDraftsOpen}
        drafts={draftsState.drafts}
        activeDraftId={activeDraftId}
        storageError={draftsState.error}
        onClose={() => setIsDraftsOpen(false)}
        onOpenDraft={handleOpenDraft}
        onDeleteDraft={handleDeleteDraft}
        onDeleteAll={handleDeleteAllDrafts}
      />
    </ToastProvider>
  );
}

export default App;

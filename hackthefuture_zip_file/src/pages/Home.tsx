import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from '../components/Footer.tsx';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  FileTextIcon,
  LayersIcon,
  LockIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XIcon,
  ZapIcon,
} from '../components/Icons.tsx';
import { buttonMotion, EASE_OUT, fadeUp, staggerContainer } from '../components/motion.ts';
import { Navbar } from '../components/Navbar.tsx';
import { SAMPLE_MESSAGES } from '../data/samples.ts';
import { maskSensitiveData } from '../lib/mask.ts';
import { prescanText } from '../lib/prescan.ts';
import { MAX_INPUT_LENGTH } from '../shared/types.ts';

interface HomeProps {
  initialText: string;
  isAnalyzing: boolean;
  errorMessage: string | null;
  draftCount: number;
  onOpenDrafts: () => void;
  onAnalyze: (text: string) => void;
}

const PROCESSING_STEPS = [
  'Scanning client request',
  'Identifying project requirements',
  'Verifying extracted information',
  'Preparing project brief',
];

const HERO_DEMOS = [
  {
    id: 'vague',
    tab: 'Vague Email',
    badge: 'Vague & Unstructured',
    badgeClass: 'bg-amber-100/80 text-amber-800',
    rawParts: [
      { text: '“Hey, we need a ', type: 'plain' },
      { text: 'modern', type: 'amber' },
      { text: ' website with a ', type: 'plain' },
      { text: 'booking calendar', type: 'green' },
      { text: ', ', type: 'plain' },
      { text: 'ASAP', type: 'amber' },
      { text: '. Budget around ', type: 'plain' },
      { text: '₹50,000', type: 'green' },
      { text: '. Mail priya@example.com”', type: 'plain' },
    ],
    score: '2 of 7 confirmed',
    rows: [
      { label: 'Deliverables', value: 'Booking calendar', status: 'confirmed' },
      { label: 'Budget', value: 'Around ₹50,000', status: 'confirmed' },
      { label: 'Deadline', value: 'Unclear (“ASAP”)', status: 'unclear' },
      { label: 'Acceptance Criteria', value: 'Missing', status: 'missing' },
    ],
    sampleIndex: 2,
  },
  {
    id: 'conflict',
    tab: 'Conflicting Scope',
    badge: '2 Conflicts Flagged',
    badgeClass: 'bg-rose-100/80 text-rose-800',
    rawParts: [
      { text: '“Portfolio site with ', type: 'plain' },
      { text: '5 pages', type: 'amber' },
      { text: ', launch ', type: 'plain' },
      { text: '15 Jan', type: 'amber' },
      { text: '. Actually make it ', type: 'plain' },
      { text: '8 pages', type: 'amber' },
      { text: ' and live by ', type: 'plain' },
      { text: '5 Jan', type: 'amber' },
      { text: '.”', type: 'plain' },
    ],
    score: 'Conflict detected',
    rows: [
      { label: 'Pages / Scope', value: '5 vs 8 pages (Conflict)', status: 'unclear' },
      { label: 'Deadline', value: '15 Jan vs 5 Jan (Conflict)', status: 'unclear' },
      { label: 'Deliverables', value: 'Portfolio & blog', status: 'confirmed' },
      { label: 'Budget', value: 'Missing', status: 'missing' },
    ],
    sampleIndex: 1,
  },
] as const;

const FEATURES = [
  {
    icon: ShieldCheckIcon,
    title: 'Evidence-Backed Grounding',
    description:
      'Every extracted detail is verified against the source message. Unmatched AI claims are automatically downgraded to Unclear.',
    accent: 'text-emerald-600 bg-emerald-50 border-emerald-200/80',
  },
  {
    icon: LockIcon,
    title: 'Privacy-First Local Masking',
    description:
      'Emails, phone numbers, links, and API keys are masked in your browser before any text leaves your device.',
    accent: 'text-indigo-600 bg-indigo-50 border-indigo-200/80',
  },
  {
    icon: AlertTriangleIcon,
    title: 'Automatic Conflict Detection',
    description:
      'Catches contradictory launch dates, page counts, or scope changes hidden across multi-part client messages.',
    accent: 'text-amber-600 bg-amber-50 border-amber-200/80',
  },
  {
    icon: LayersIcon,
    title: '7-Field Brief Structure',
    description:
      'Organizes messy requests into Deliverables, Design, Pages, Content Owner, Deadline, Budget, and Acceptance Criteria.',
    accent: 'text-blue-600 bg-blue-50 border-blue-200/80',
  },
  {
    icon: MessageSquareIcon,
    title: 'Smart Clarification Questions',
    description:
      'Generates prioritized follow-up questions for unclear or missing scope so you never quote blind.',
    accent: 'text-violet-600 bg-violet-50 border-violet-200/80',
  },
  {
    icon: ZapIcon,
    title: 'Instant Inline Editing & Export',
    description:
      'Edit any field, manage your deliverables checklist, auto-save drafts locally, and copy client-ready summaries in one click.',
    accent: 'text-sky-600 bg-sky-50 border-sky-200/80',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Paste & Mask Locally',
    description:
      'Drop in any raw email, WhatsApp thread, or Slack message. Sensitive contacts and links are masked locally in your browser.',
  },
  {
    step: '02',
    title: 'AI Structured Extraction',
    description:
      'Only the masked text is analyzed to extract project requirements, timelines, budgets, and prioritized clarification questions.',
  },
  {
    step: '03',
    title: 'Verify, Edit & Export',
    description:
      'Deterministic code checks every quote, flags conflicts, computes your completeness score, and lets you refine before exporting.',
  },
];

export function Home({
  initialText,
  isAnalyzing,
  errorMessage,
  draftCount,
  onOpenDrafts,
  onAnalyze,
}: HomeProps) {
  const [text, setText] = useState(initialText);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [heroDemoIndex, setHeroDemoIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isAnalyzing) {
      setActiveStepIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev < PROCESSING_STEPS.length - 1 ? prev + 1 : prev));
    }, 650);
    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  const charCount = text.length;
  const trimmedLength = text.trim().length;
  const isOverLimit = charCount > MAX_INPUT_LENGTH;
  const canAnalyze = trimmedLength > 0 && !isOverLimit && !isAnalyzing;
  const usage = Math.min(charCount / MAX_INPUT_LENGTH, 1);

  const maskPreview = useMemo(() => {
    if (trimmedLength === 0) return null;
    const { counts } = maskSensitiveData(text);
    const total = counts.email + counts.phone + counts.link + counts.key;
    if (total === 0) return null;
    const parts: string[] = [];
    if (counts.email > 0) parts.push(`${counts.email} email${counts.email === 1 ? '' : 's'}`);
    if (counts.phone > 0) parts.push(`${counts.phone} phone${counts.phone === 1 ? '' : 's'}`);
    if (counts.link > 0) parts.push(`${counts.link} link${counts.link === 1 ? '' : 's'}`);
    if (counts.key > 0) parts.push(`${counts.key} key${counts.key === 1 ? '' : 's'}`);
    return `Will mask locally before API call: ${parts.join(', ')}`;
  }, [text, trimmedLength]);

  const liveSignals = useMemo(() => {
    if (trimmedLength === 0) return null;
    const scan = prescanText(text);
    return {
      vague: scan.vagueWords.length,
      dates: scan.dates.length,
      budgets: scan.budgets.length,
      counts: scan.counts.length,
    };
  }, [text, trimmedLength]);

  const activeHeroDemo = HERO_DEMOS[heroDemoIndex] ?? HERO_DEMOS[0];

  function scrollToAnalyzer() {
    const el = document.getElementById('analyzer');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => textareaRef.current?.focus(), 400);
    }
  }

  function scrollToHowItWorks() {
    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSubmit() {
    if (!canAnalyze) return;
    onAnalyze(text);
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      <Navbar
        draftCount={draftCount}
        onOpenDrafts={onOpenDrafts}
        onStartAnalyzing={scrollToAnalyzer}
      />

      {/* Ambient animated background orbs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-16 -z-10 overflow-hidden">
        <motion.div
          animate={{ y: [0, -16, 0], x: [0, 10, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="mx-auto h-80 w-[42rem] rounded-full bg-gradient-to-r from-indigo-200/40 via-blue-200/35 to-violet-200/40 blur-3xl"
        />
      </div>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pt-16 lg:pb-16 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
                className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-xs"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgb(16_185_129/0.8)]" />
                Evidence-Verified AI Brief Engine
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.55, ease: EASE_OUT }}
                className="mt-5 text-balance font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]"
              >
                Turn Unclear Client Requests Into{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 bg-clip-text text-transparent">
                  Crystal-Clear Project Briefs.
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16, duration: 0.5, ease: EASE_OUT }}
                className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-slate-600 sm:text-lg"
              >
                Stop guessing what clients meant. Unblur masks sensitive data locally, extracts key
                requirements with AI, and deterministically verifies every claim against the
                original message.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24, duration: 0.5, ease: EASE_OUT }}
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <motion.button
                  {...buttonMotion}
                  type="button"
                  onClick={scrollToAnalyzer}
                  className="btn btn-primary btn-lg inline-flex h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-b from-indigo-600 to-blue-600 px-6 text-sm font-semibold text-white shadow-[0_1px_0_0_rgb(255_255_255/0.2)_inset,0_8px_20px_-6px_rgb(79_70_229/0.55)] transition-all duration-200 hover:from-indigo-500 hover:to-blue-500 hover:shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_12px_26px_-6px_rgb(79_70_229/0.65)]"
                >
                  Start Analyzing
                  <ArrowRightIcon className="h-4 w-4" />
                </motion.button>
                <motion.button
                  {...buttonMotion}
                  type="button"
                  onClick={scrollToHowItWorks}
                  className="btn btn-secondary btn-lg inline-flex h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-xs transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                  Explore How It Works
                </motion.button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.34, duration: 0.5 }}
                className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500"
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircleIcon className="h-4 w-4 text-emerald-600" />
                  Zero hallucinated quotes
                </span>
                <span className="flex items-center gap-1.5">
                  <LockIcon className="h-4 w-4 text-indigo-600" />
                  Local PII masking
                </span>
                <span className="flex items-center gap-1.5">
                  <SparklesIcon className="h-4 w-4 text-blue-600" />
                  No login required
                </span>
              </motion.div>
            </div>

            {/* HERO VISUAL TRANSFORMATION ILLUSTRATION */}
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.18, duration: 0.65, ease: EASE_OUT }}
              className="relative lg:col-span-6"
            >
              <div className="surface-elevated overflow-hidden p-4 sm:p-5">
                {/* Interactive Demo Scenario Switcher */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                    {HERO_DEMOS.map((demo, idx) => (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => setHeroDemoIndex(idx)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                          heroDemoIndex === idx
                            ? 'bg-white text-indigo-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {demo.tab}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const sample = SAMPLE_MESSAGES[activeHeroDemo.sampleIndex];
                      if (sample) setText(sample.text);
                      scrollToAnalyzer();
                    }}
                    className="cursor-pointer text-[11px] font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
                  >
                    Try this sample &rarr;
                  </button>
                </div>

                {/* Raw vague message */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <FileTextIcon className="h-3.5 w-3.5 text-slate-400" />
                      Raw Client Message
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${activeHeroDemo.badgeClass}`}>
                      {activeHeroDemo.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {activeHeroDemo.rawParts.map((part, i) =>
                      part.type === 'amber' ? (
                        <span key={i} className="rounded bg-amber-100 px-1 text-amber-900">
                          {part.text}
                        </span>
                      ) : part.type === 'green' ? (
                        <span key={i} className="rounded bg-emerald-100 px-1 text-emerald-900">
                          {part.text}
                        </span>
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )}
                  </p>
                </div>

                {/* Transformation arrow */}
                <div className="my-2.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-indigo-600">
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-indigo-200 to-transparent" />
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5">
                    <SparklesIcon className="h-3 w-3" />
                    Unblur Verification
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-indigo-200 to-transparent" />
                </div>

                {/* Structured brief output */}
                <div className="rounded-xl border border-indigo-100 bg-white p-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-slate-900">
                      Verified Project Brief
                    </span>
                    <span
                      className={`chip text-[10px] font-semibold ${
                        activeHeroDemo.id === 'conflict'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {activeHeroDemo.score}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {activeHeroDemo.rows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <span
                          className={`flex items-center gap-1.5 font-medium ${
                            row.status === 'confirmed'
                              ? 'text-emerald-700'
                              : row.status === 'unclear'
                                ? 'text-amber-700'
                                : 'text-rose-600'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              row.status === 'confirmed'
                                ? 'bg-emerald-500'
                                : row.status === 'unclear'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                            }`}
                          />
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* INTERACTIVE ANALYSIS WORKSPACE */}
        <section id="analyzer" className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="surface-elevated relative overflow-hidden p-5 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                  Interactive Brief Analyzer
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Paste any client email, chat log, or discovery note to extract and verify a brief.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {text.length > 0 && (
                  <motion.button
                    {...buttonMotion}
                    type="button"
                    onClick={() => setText('')}
                    disabled={isAnalyzing}
                    className="btn btn-ghost btn-sm text-slate-500"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                    Clear input
                  </motion.button>
                )}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="client-message-input" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Client message
                </label>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    isOverLimit ? 'text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {charCount.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()} characters
                </span>
              </div>

              <textarea
                ref={textareaRef}
                id="client-message-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canAnalyze) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                disabled={isAnalyzing}
                placeholder="Paste a client email or chat message, e.g. Need a modern website with a contact form, ASAP..."
                rows={7}
                className={`field mt-2 block w-full resize-y rounded-xl bg-slate-50/50 p-4 text-sm leading-relaxed ${
                  isOverLimit ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''
                }`}
              />

              {/* Live local pre-scan signals */}
              <AnimatePresence>
                {liveSignals &&
                  (liveSignals.vague > 0 ||
                    liveSignals.dates > 0 ||
                    liveSignals.budgets > 0 ||
                    liveSignals.counts > 0) && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="mt-2.5 flex flex-wrap items-center gap-1.5"
                    >
                      <span className="text-[11px] font-semibold text-slate-500">Live pre-scan:</span>
                      {liveSignals.vague > 0 && (
                        <span className="chip border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-800">
                          {liveSignals.vague} vague term{liveSignals.vague === 1 ? '' : 's'}
                        </span>
                      )}
                      {liveSignals.dates > 0 && (
                        <span className="chip border-blue-200 bg-blue-50 text-[10px] font-semibold text-blue-700">
                          {liveSignals.dates} date{liveSignals.dates === 1 ? '' : 's'}
                        </span>
                      )}
                      {liveSignals.budgets > 0 && (
                        <span className="chip border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-700">
                          {liveSignals.budgets} budget mention{liveSignals.budgets === 1 ? '' : 's'}
                        </span>
                      )}
                      {liveSignals.counts > 0 && (
                        <span className="chip border-indigo-200 bg-indigo-50 text-[10px] font-semibold text-indigo-700">
                          {liveSignals.counts} scope count{liveSignals.counts === 1 ? '' : 's'}
                        </span>
                      )}
                    </motion.div>
                  )}
              </AnimatePresence>

              {/* Visual character progress */}
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <motion.div
                  className={`h-full rounded-full ${
                    isOverLimit
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500'
                  }`}
                  animate={{ width: `${usage * 100}%` }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                />
              </div>

              {isOverLimit && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-xs font-medium text-rose-600"
                >
                  Message exceeds the {MAX_INPUT_LENGTH.toLocaleString()}-character limit. Please
                  shorten it to analyze.
                </motion.p>
              )}

              {/* Sample messages */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Try a sample:</span>
                {SAMPLE_MESSAGES.map((sample) => (
                  <motion.button
                    key={sample.id}
                    {...buttonMotion}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => setText(sample.text)}
                    className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                  >
                    {sample.label}
                  </motion.button>
                ))}
              </div>

              {/* Privacy note + live masking preview */}
              <div className="tile mt-5 px-4 py-3 text-xs leading-relaxed text-slate-600">
                <p>
                  <strong className="font-semibold text-slate-900">Privacy-first masking:</strong>{' '}
                  Emails, phone numbers, links, and API keys are masked in your browser before the
                  API call. Names and free-text details may not be caught automatically—your original
                  message stays in this browser.
                </p>
                {maskPreview && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-1.5 flex items-center gap-1.5 font-semibold text-emerald-700"
                  >
                    <ShieldCheckIcon className="h-3.5 w-3.5" />
                    {maskPreview}
                  </motion.p>
                )}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                >
                  {errorMessage}
                </div>
              )}

              {/* 4-step live processing state */}
              <AnimatePresence>
                {isAnalyzing && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-5 overflow-hidden rounded-xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/90 via-violet-50/60 to-blue-50/90 p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-indigo-950">
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
                        Analyzing &amp; verifying brief...
                      </span>
                      <span className="rounded-full border border-indigo-200/80 bg-white/80 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-indigo-700 shadow-2xs">
                        Step {activeStepIndex + 1} of {PROCESSING_STEPS.length}
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100/90" aria-hidden="true">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-blue-500"
                        initial={{ width: '0%' }}
                        animate={{
                          width: `${((activeStepIndex + 1) / PROCESSING_STEPS.length) * 100}%`,
                        }}
                        transition={{ duration: 0.4, ease: EASE_OUT }}
                      />
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {PROCESSING_STEPS.map((stepLabel, idx) => {
                        const isDone = idx < activeStepIndex;
                        const isCurrent = idx === activeStepIndex;
                        return (
                          <motion.div
                            key={stepLabel}
                            initial={{ opacity: 0.6, scale: 0.98 }}
                            animate={{
                              opacity: isDone || isCurrent ? 1 : 0.65,
                              scale: isCurrent ? 1.01 : 1,
                            }}
                            transition={{ duration: 0.25 }}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-all ${
                              isCurrent
                                ? 'border-indigo-200 bg-white font-semibold text-indigo-700 shadow-xs'
                                : isDone
                                  ? 'border-emerald-200/80 bg-emerald-50/80 font-medium text-emerald-700'
                                  : 'border-slate-200/60 bg-white/50 text-slate-400'
                            }`}
                          >
                            {isDone ? (
                              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            ) : isCurrent ? (
                              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-indigo-600 shadow-[0_0_8px_rgb(79_70_229/0.7)]" />
                            ) : (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
                            )}
                            <span>{stepLabel}</span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  No account required. Every AI output is verified by deterministic code.
                </p>
                <motion.button
                  {...buttonMotion}
                  type="button"
                  disabled={!canAnalyze}
                  onClick={handleSubmit}
                  className={`btn btn-primary btn-lg inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 text-sm font-semibold transition-all duration-200 ease-out select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-2 sm:w-auto ${
                    canAnalyze
                      ? 'bg-gradient-to-b from-indigo-600 to-blue-600 text-white shadow-[0_1px_0_0_rgb(255_255_255/0.2)_inset,0_8px_20px_-6px_rgb(79_70_229/0.55)] hover:from-indigo-500 hover:to-blue-500 hover:shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_12px_26px_-6px_rgb(79_70_229/0.65)]'
                      : 'cursor-not-allowed bg-slate-300 text-slate-500 opacity-70 shadow-none'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <span
                        className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                        aria-hidden="true"
                      />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze message
                      <ArrowRightIcon className="h-4 w-4" />
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-indigo-600">Capabilities</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Built for agencies, freelancers, and product teams
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Unblur combines LLM extraction with strict deterministic verification so you never
              miss a hidden risk or fabricated requirement.
            </p>
          </div>

          <motion.div
            variants={staggerContainer(0.06)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-40px' }}
            className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  variants={fadeUp}
                  whileHover={{ y: -4 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="surface group p-6 transition-shadow hover:shadow-[0_16px_40px_-16px_rgb(79_70_229/0.16)]"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </motion.div>
              );
            })}
          </motion.div>
        </section>

        {/* 3-STEP HOW IT WORKS SECTION */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pb-24">
          <div className="surface-elevated overflow-hidden p-6 sm:p-10">
            <div className="mx-auto max-w-2xl text-center">
              <p className="eyebrow text-indigo-600">How It Works</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Three steps from messy message to verified brief
              </h2>
            </div>

            <motion.div
              variants={staggerContainer(0.08)}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-40px' }}
              className="mt-10 grid gap-6 md:grid-cols-3"
            >
              {HOW_IT_WORKS.map((item) => (
                <motion.div
                  key={item.step}
                  variants={fadeUp}
                  className="relative rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6"
                >
                  <span className="inline-flex rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 px-2.5 py-1 font-display text-xs font-bold text-white shadow-xs">
                    Step {item.step}
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      </main>

      <Footer onOpenDrafts={onOpenDrafts} />
    </div>
  );
}

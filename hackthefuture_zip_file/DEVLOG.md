# Unblur: Dev Log

Newest entry first. Format: date, change, reason, known issues.

## 2026-12-30 — Agreed-brief protection & Generate message (Part C)
- **Change:**
  - Protected agreed briefs: disabled direct edits in `ReviewPanel`, `BriefPanel`, `Checklist`, and `"Add client reply"` in `ClientReplyPanel` once `v1` is locked (viewing, quote highlighting, and Copy still work; filling open fields goes through Scope Guard creating a new version). Added `isSameBriefValue` in `src/lib/scopeVerify.ts` (showing `"No change"` with no Accept button), `diffBriefAgainstVersion` / `hasChangesSinceVersion` / `getLatestVersion` / `cloneVersionPoints` in `src/lib/versions.ts`, drift recovery banner in `src/pages/Review.tsx` (**"Save current state as v2"** primary, **"Restore v1"** with lost-changes confirmation), and updated header/progress strip/agreed badge to always show the latest version number.
  - Built Part C (**Generate message**): added `src/lib/messageDraft.ts` (`buildTemplateMessage`, `hasInventedNumbersOrDates`, `verifyDraftMessage`), `src/components/MessageComposer.tsx` (light theme, closed by default, Close button, Friendly/Professional × English/Hinglish, editable draft, Regenerate, Copy), extended `src/shared/types.ts`, `src/shared/schema.ts`, and `api/analyze.ts` with `mode: 'draft_message'` (`DRAFT_MESSAGE_SYSTEM_PROMPT`), wired into `QuestionList.tsx` (open questions) and `ScopeGuardPanel.tsx` (`new`/`changed`/`removed` items), and added `tests/message-draft.test.ts` plus new tests in `tests/versions.test.ts` and `tests/scope-verify.test.ts`. Updated `PROJECT.md` and `TASKS.md`.
- **Reason:** Prevent silent drift after `v1` agreement and provide safe, masked, editable client message drafts that never invent prices/dates or misstate approval status.
- **Known issues:** All 14 test files (`88/88` tests) and `npm run build` pass. Live browser visual spot-check and Vercel deployment remain.

## 2026-12-30 — Scope Guard (Part B, light theme)
- **Change:** Added `src/components/ScopeGuardPanel.tsx` using the existing light Review panel styles (`bg-white`, `bg-slate-50/70`, `border-slate-200`, `border-slate-300`, blue primary button, coloured badges only for labels: New orange, Changed blue, Removed red, Already agreed green, Question purple, Unclear amber). Extended `src/shared/types.ts`, `src/shared/schema.ts`, `api/analyze.ts` (`mode: 'scope_check'` with `SCOPE_CHECK_SYSTEM_PROMPT`), `src/lib/scopeVerify.ts` (`verifyScopeChanges`, `canCreateVersionFromScopeChange`), `src/lib/versions.ts` (`applyScopeChange`), `src/lib/storage.ts` (optional `scopeChanges`, `scopeCheckNoChanges`), `src/pages/Review.tsx`, and `src/App.tsx`. Added unit tests in `tests/scope-verify.test.ts` and `tests/versions.test.ts`.
- **Reason:** Deliver Part B (Scope Guard) with verified quotes, Unclear safety lock, manual fallback entry, version history (`v2`, `v3`, … for New/Changed/Removed; logging only for Already agreed/Question), and one-line collapsed summary after all items are decided.
- **Known issues:** Part C (Generate message composer) awaits user `"CONTINUE C"`. Live browser visual check was not run automatically here.

## 2026-12-30 — Client Reply and Scope Guard (Part A only)
- **Change:** Added `src/lib/versions.ts`, `src/lib/scopeVerify.ts`, `src/components/ClientReplyPanel.tsx` (dark-surface styling with no white cards/inputs), `tests/versions.test.ts` (3 tests), and `tests/scope-verify.test.ts` (2 tests). Extended `src/shared/types.ts`, `src/shared/schema.ts`, `api/analyze.ts` (optional `mode: 'analyze' | 'reply_check'`, keeping existing `/api/analyze` behavior intact), `src/lib/storage.ts` (optional `versions`, `agreedVersionId`, `pendingReplyItems` fields), `src/components/QuestionList.tsx`, `src/pages/Review.tsx` (**Clarify > Agreed > Scope Guard** progress strip + header **Scope Guard** button disabled with hint until `v1` is locked), and `src/App.tsx`.
- **Reason:** Deliver Part A (Client Reply before work starts + locking `v1` with open-field warning) first so the user can test it before starting Parts B and C.
- **Known issues:** Parts B (Scope Guard checking/labelling/history) and C (AI Client Message composer) are pending user `"CONTINUE"`. Live browser visual check on the running app was not run automatically here.

## 2026-12-30 — Polish Review page layout and add `lucide-react` icons
- **Change:** Installed `lucide-react@1.96.0` and disclosed it in `src/pages/About.tsx`. Added `src/components/FieldIcon.tsx` (`Layers`, `Palette`, `FileText`, `User`, `Calendar`, `Wallet`, `ClipboardCheck`). Added consistent `strokeWidth={1.75}` icons across `StatusBadge.tsx` (`CheckCircle2`, `AlertCircle`, `XCircle`, keeping text labels), panel headers (`MessageSquareText`, `ListChecks`, `FilePenLine`), header/action buttons (`ArrowLeft`, `FolderOpen`, `Info`, `Copy`, `Undo2`), and removed emojis. Updated `src/pages/Review.tsx`, `OriginalPanel.tsx`, `ReviewPanel.tsx`, `BriefPanel.tsx`, and `QuestionList.tsx` so desktop (`>=1200px`) uses a single 3-column equal-height row (`h-[max(520px,calc(100vh-140px))]`, `gap-5`, equal `min-h-[72px]` panel headers, body-only scrolling), Client questions sits full-width below with `mt-5`, mobile tabs are removed so all panels stack neatly below `1200px`, and **Copy brief** is the blue primary button (`bg-blue-600`). Preserved existing background/border color classes.
- **Reason:** Align the three top panels cleanly at desktop viewports (including `1366x768`), keep icons consistent and accessible, and avoid changing logic, data, API, masking, verification, scoring, or clarify options.
- **Known issues:** `src/index.css` currently contains only `@import "tailwindcss";` with standard Tailwind light classes (`bg-slate-50`/`bg-white`), so any dark appearance in the user's running browser comes from outside this repo's CSS; existing color classes were kept intact. Live browser visual checks at 1440, 1366, 1024, and 390px were not run automatically here.

## 2026-12-30 — Add "Clarify with options" feature
- **Change:** Added `src/lib/clarify.ts` and `tests/clarify.test.ts` (11 tests), updated `src/shared/types.ts` (optional `chosenByClient`, `previousSnapshot`, and `SessionConflict[]` on `ReviewSession`), `src/lib/storage.ts` (optional Zod fields for backward-compatible draft loading), `src/lib/brief.ts` (`chosenByClient` on `BriefField`; `formatQuestionsForCopy` appends `A`/`B`/`C`/`D` options and `(please share an exact date)` for date questions), `src/App.tsx` (`handleConfirmClientChoice`, `handleUndoClientChoice`, clearing `chosenByClient` on manual edits, resolving/restoring structured conflicts), `src/pages/Review.tsx` (moved `QuestionList` full width below the three columns), `src/components/QuestionList.tsx` (HTML/CSS style preview cards A Minimal / B Bold / C Corporate, date input formatted as `15 January 2027`, `"simple"` 4 options with required `"Other"` text input, conflict-only options taking priority, Confirm/Undo controls), `src/components/ReviewPanel.tsx` and `src/components/BriefPanel.tsx` (`"Chosen by client"` badge), and `src/components/ExportModal.tsx` (passing `points` and `conflicts` to `formatQuestionsForCopy`). Updated `PROJECT.md` and `TASKS.md`.
- **Reason:** Help freelancers record exact client clarifications for vague words (`clean`, `modern`, `ASAP`, `simple`, etc.) and conflicts without the app ever guessing or pre-selecting answers.
- **Known issues:** None in automated tests (`70/70` passed) or production build (`tsc --noEmit && vite build`). Visual spot-check in a browser at 360px/1024px/1440px and Vercel deployment remain.

## 2026-12-29 — Fix `vercel dev` missing `LLM_API_KEY` from `.env.local`
- **Change:** Copied local `.env.local` to `.env` (already in `.gitignore`) and updated `.env.example` and `README.md` to tell local developers to use `.env` with `vercel dev`.
- **Reason:** Live probe against `http://localhost:3000/api/analyze` returned `503 AI_UNAVAILABLE: AI analysis is not configured on the server.` because Vercel CLI `69.10.0` did not load `.env.local` into local serverless functions, only `.env`.
- **Known issues:** None locally — `POST http://localhost:3000/api/analyze` now returns `200 OK` with live Gemini `gemini-3.5-flash-lite` structured JSON. Deploy to Vercel and live-link testing remain pending.

## 2026-12-29 — Update Gemini default model to `gemini-3.5-flash-lite`
- **Change:** Updated `DEFAULT_MODEL` in `api/analyze.ts`, `LLM_MODEL` in `.env.example` and local `.env.local`, `tests/analyze.test.ts`, and `README.md` from `gemini-2.5-flash` to `gemini-3.5-flash-lite`.
- **Reason:** Live probe returned HTTP `404`: `models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite`.
- **Known issues:** Live handler call verified against Gemini returning `200 OK` with exact grounded quotes and 1 of 7 confirmed on Acceptance #1. Deploy to Vercel and live-link testing remain pending.

## 2026-12-29 — Fix `vercel.json` SPA rewrite breaking Vite dev modules
- **Change:** Replaced the catch-all rewrite `"/((?!api/).*)" -> "/index.html"` in `vercel.json` with explicit route rewrites for `"/review"` and `"/about"`.
- **Reason:** Under `vercel dev`, the catch-all rewrite intercepted Vite module requests (`/src/main.tsx`, `/@vite/client`, `/@react-refresh`), returning HTML instead of JS and causing a blank white page.
- **Known issues:** Live Gemini API verification still pending once `vercel dev` restarts cleanly.

## 2026-12-29 — Acceptance tests, mobile/a11y check, Vercel config, and README (Phase 8, Tasks 1–3)
- **Change:** Added `tests/acceptance.test.ts` covering all 7 scenarios in `PROJECT.md` section 10 end-to-end (email masking + 1 of 7 score, fabricated quote downgrade, 5 vs 8 pages conflict, prompt injection framed & blocked by grounding gate, missing API key/fallback, phone masking vs `₹50,000` budget, empty/over-limit blocking). Applied 360px mobile fixes (`max-w-full` on `QuestionList` field selector, shorter `"Brief"` tab label on `Review.tsx`), ran static check confirming zero `dangerouslySetInnerHTML` and zero `any` types across `src/` and `api/`, added `vercel.json` for SPA route rewrites (`/review`, `/about`), and wrote `README.md` with setup, env vars, architecture, deployment steps, AI/library disclosure, and known limitations.
- **Reason:** Verify all acceptance requirements and prepare repository for deployment and judging.
- **Known issues:** `Deploy to Vercel and test the live link` remains unchecked because deployment requires the team's Vercel account and `LLM_API_KEY`. Live end-to-end browser verification against a real Gemini key is still to be run after deployment.

## 2026-12-29 — Saved drafts drawer and About page (Phase 7, Tasks 1–2)
- **Change:** Added `src/lib/storage.ts` + `tests/storage.test.ts` (5 tests), `src/components/SavedDraftsDrawer.tsx`, and `src/pages/About.tsx`. Drafts persist under one versioned `localStorage` key (`unblur.drafts.v1`), validated with Zod so corrupt, outdated, unavailable, or throwing storage degrades gracefully with clear error banners. Wired auto-save on analyze/edit (pure outside `setSession` updater for StrictMode safety), **Open draft** (reopening `/review` with zero new AI call), **Delete**, **Delete all**, and navigation links to Saved drafts and `/about` in both `Home` and `Review`. `About` discloses AI usage, masking limits, browser-only storage, and exact library versions.
- **Reason:** Complete browser-only draft persistence and responsible-design disclosure (`PROJECT.md` FR-10, FR-12).
- **Known issues:** None in local unit tests. Phase 8 remains for full acceptance testing, mobile/accessibility review, `README.md`, and Vercel deployment.

## 2026-12-29 — Questions, export modal, and local AI fallback (Phase 6, Tasks 1–2)
- **Change:** Added `buildLocalFallbackAnalysis` to `src/lib/brief.ts` with `tests/fallback.test.ts` (2 tests), added `src/components/QuestionList.tsx` and `src/components/ExportModal.tsx`, added optional `fallbackReason` to `ReviewSession`, and updated `src/pages/Review.tsx` and `src/App.tsx`. On any API error, timeout, invalid response, or offline network failure, Unblur keeps the user's text, runs local pre-scan + conflict detection (marking zero fields Confirmed, detected items Unclear, and untouched fields Missing with `"Not checked by AI"`), opens `/review` with an `"AI analysis unavailable"` banner and **Retry** button. `QuestionList` supports editing, reordering, removing, and adding up to 5 questions (showing `"No open questions"` when empty); `ExportModal` previews plain-text questions or brief with Clipboard API copy, success feedback, and clipboard-error guidance. Fixed immutable array copying when sorting questions on add.
- **Reason:** Make Unblur reliable and useful end-to-end even when the AI is slow or unavailable, and provide safe user-reviewed copy/export (`PROJECT.md` FR-9, FR-11).
- **Known issues:** Saved drafts (`localStorage`) and the About disclosure page are next in Phase 7.

## 2026-12-29 — Core UI: Home, Review, and editing (Phase 5, Tasks 1–3)
- **Change:** Replaced the placeholder `src/App.tsx` with full routing (`/` and `/review`) and added `src/pages/Home.tsx`, `src/pages/Review.tsx`, `src/components/StatusBadge.tsx`, `OriginalPanel.tsx`, `ReviewPanel.tsx`, `BriefPanel.tsx`, and `Checklist.tsx`, plus `ReviewSession` in `src/shared/types.ts`. Includes 4,000-character counter and limit blocking, sample loader, live local masking preview, explicit free-text privacy disclosure, 3-column desktop / tabbed mobile review workspace, plain-text quote highlighting (no `dangerouslySetInnerHTML`), status badges with text labels (`Confirmed`, `Unclear`, `Unclear (unverified)`, `Missing`), inline editing marked `"Edited by you"`, live completeness score bar, and confirmed-only deliverables checklist. Fixed checked-item index shifting on deliverable removal in `Checklist.tsx`.
- **Reason:** Deliver the end-to-end UI workflow so users can paste, review, highlight quotes, and edit briefs (`PROJECT.md` FR-1, FR-8).
- **Known issues:** When running only `npm run dev` (without `vercel dev` and `LLM_API_KEY`), `/api/analyze` is unreachable and shows an inline error message; Phase 6 will add the automatic local fallback mode, Retry button, `QuestionList`, and `ExportModal`.

## 2026-12-29 — Serverless API `/api/analyze` (Phase 4, Tasks 1–2)
- **Change:** Added `api/analyze.ts` and `tests/analyze.test.ts` (8 tests), and included `api` in `tsconfig.json` for strict type-checking. Implements POST-only validation (405 + `Allow: POST`), request body validation via `analyzeRequestSchema` (400 `INVALID_INPUT`), server-side `LLM_API_KEY` / `LLM_MODEL` (default `gemini-2.5-flash`, key sent in `x-goog-api-key` header, safe model-name check), prompt-injection-resistant `SYSTEM_PROMPT` framing client text inside `<client_message>`, Zod validation via `aiAnalysisSchema` (stripping extra fields like `score`/`verified`/`span`), code-fence stripping, one retry on invalid JSON/schema, shared 30-second `AbortController` timeout (504 `AI_TIMEOUT`), 502 `AI_INVALID_OUTPUT`, 503 `AI_UNAVAILABLE`, and zero logging of message text or API key.
- **Reason:** Keep the LLM API key strictly server-side and enforce reliable structured output with predictable error codes (`PROJECT.md` FR-4).
- **Known issues:** Verified with mocked `fetch` unit tests; live Gemini API verification with `vercel dev` and a real `LLM_API_KEY` is still pending (will also run in Phase 8 acceptance testing / deployment).

## 2026-12-29 — Completeness score and brief builder (Phase 3, Task 3)
- **Change:** Added `src/lib/score.ts`, `src/lib/brief.ts`, and `tests/score-brief.test.ts` (5 tests). Implements `getFieldStatus`, `calculateScore` (`confirmed / 7`, formatted as `"X of 7 confirmed"`), `buildBrief` (locking non-confirmed fields strictly to `"To be confirmed"` and building a confirmed-only deliverables checklist), and plain-text copy formatters (`formatQuestionsForCopy`, `formatBriefForCopy`).
- **Reason:** Enforce deterministic scoring, brief uncertainty locks, and export formatting (`PROJECT.md` FR-7, FR-8, FR-9).
- **Known issues:** None.

## 2026-12-29 — Conflict detector (Phase 3, Task 2)
- **Change:** Added `src/lib/conflicts.ts` and `tests/conflicts.test.ts` (5 tests). Detects conflicting calendar dates, same-unit durations, and page/item counts across a single message; collapses equivalent formats (e.g., `"5 pages"` vs `"five pages"`, `"15 January"` vs `"15th Jan"`); downgrades conflicted fields to `unclear` with both quotes noted while never overwriting points with `editedByUser === true`.
- **Reason:** Catch contradictions inside a single client message so conflicted details are never marked Confirmed (`PROJECT.md` FR-6).
- **Known issues:** Comparing a calendar date directly against a relative duration (e.g., `"15 January"` vs `"in 2 weeks"`) is not attempted since the reference date may vary.

## 2026-12-29 — Grounding gate (Phase 3, Task 1)
- **Change:** Added `src/lib/grounding.ts` and `tests/grounding.test.ts` (9 tests). Normalises spacing and curly quotes with character-level offset tracking; downgrades unmatched or unsupported quotes to `"Unclear (unverified)"` with `value = null`; enforces `missing` nulls; verifies numbers, amounts, months, and lakh/crore claims in `confirmed` values appear in their quotes; adds omitted fields as `missing`; filters open-field questions sorted by priority (max 5); and maps verified quote spans back to original text via `mapMaskedSpanToOriginal`.
- **Reason:** Treat AI output strictly as an untrusted suggestion so zero unsupported facts are marked Confirmed (`PROJECT.md` FR-5).
- **Known issues:** Semantic misreading of a real, verified quote (e.g., negation) still relies on user review, as noted in the plan.

## 2026-12-29 — Local pre-scan rules (Phase 2, Task 2)
- **Change:** Added `src/lib/prescan.ts` and `tests/prescan.test.ts` (8 tests). Detects editable vague words (`DEFAULT_VAGUE_WORDS`), dates/durations, budgets (`₹`, `Rs`, `INR`, `$`, `€`, `£`, `k`, `lakh`, `crore`), and page/item counts (digits and small number words). Ignores masking placeholders (`[EMAIL_1]`, etc.) and excludes metric units like `10km`/`50k px` from budgets. Fixed budget regex (`\d+(?:,\d+)*`) so trailing commas like `"₹50,000,"` are not captured.
- **Reason:** Provide fast, deterministic client-side detection for both review highlights and AI-failure fallback mode (`PROJECT.md` FR-3, FR-11).
- **Known issues:** Pattern-based detection may still miss unusual phrasing or colloquial Indian number formats outside standard patterns.

## 2026-12-29 — Sensitive-data masking and offset map (Phase 2, Task 1)
- **Change:** Added `src/lib/mask.ts` and `tests/mask.test.ts` (10 tests). Implements `maskSensitiveData` (replacing emails, URLs, API-key-like strings/labeled secrets, and phone numbers including Indian `+91`/`9XXXXXXXXX` formats with numbered placeholders while reusing identical values) and `mapMaskedSpanToOriginal` for mapping masked spans back to original indices. Explicitly guards against masking dates and currency budgets.
- **Reason:** Keep raw sensitive data in the browser while preserving exact quote highlight offsets (`PROJECT.md` FR-2, FR-5).
- **Known issues:** By design, names and unstructured free-text personal details are not masked; the UI will disclose this limitation.

## 2026-12-29 — Types, Zod schema, and sample messages (Phase 1, Task 4)
- **Change:** Installed `zod` and added `src/shared/types.ts`, `src/shared/schema.ts`, and `src/data/samples.ts`. Defined the 7 fixed `FIELD_KEYS` / `FIELD_LABELS`, `MAX_INPUT_LENGTH` (`4000`), `TO_BE_CONFIRMED` (`"To be confirmed"`), AI vs verified `Point` types, `API_ERROR_CODES`, Zod schemas shared by client and server (stripping unknown AI fields like `score`, `verified`, `span`), and 3 sample messages covering vague terms/email masking, conflicting scope/dates, and budget/phone masking.
- **Reason:** Establish the single source of truth data contract before building local rules, verification, API, and UI.
- **Known issues:** None. Schema validation tests will be covered alongside verification modules in Phases 2–3.

## 2026-12-29 — Folder structure, `.gitignore`, and `.env.example` (Phase 1, Task 3)
- **Change:** Added `.gitignore` (ignoring `node_modules/`, `dist/`, `.env*`, `.vercel/`, logs, editor files, coverage), `.env.example` (`LLM_API_KEY`, `LLM_MODEL`), and empty directory placeholders (`.gitkeep`) for `api/`, `src/pages/`, `src/components/`, `src/lib/`, and `tests/`.
- **Reason:** Match the `PROJECT.md` layout and prevent accidentally committing secrets or build artifacts.
- **Known issues:** None.

## 2026-12-29 — Installed package versions (Phase 1, Task 2)
- **Change:** Recorded exact installed versions from `npm list --depth=0` (Node `v22.16.0`, npm `10.9.2`):
  - Dependencies: `react@19.3.1`, `react-dom@19.3.1`, `react-router-dom@7.18.8`, `zod@4.6.7`
  - Dev dependencies: `@tailwindcss/vite@4.3.5`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`, `@vitejs/plugin-react@6.4.0`, `tailwindcss@4.3.5`, `typescript@7.1.2`, `vite@8.4.6`, `vitest@5.1.2`
- **Reason:** Track exact toolchain versions for reproducibility and hackathon disclosure.
- **Known issues:** None.

## 2026-12-29 — Project scaffold (Phase 1, Task 1)
- **Change:** Created `package.json`, `index.html`, `tsconfig.json` (strict mode), `tsconfig.node.json`, `vite.config.ts`, `src/vite-env.d.ts`, `src/index.css`, `src/main.tsx`, and minimal `src/App.tsx`. Installed React, React DOM, React Router, Vite, `@vitejs/plugin-react`, TypeScript, Tailwind CSS (`@tailwindcss/vite`), Vitest, and React type packages.
- **Reason:** Set up the base frontend, routing, styling, strict TypeScript checking, and test runner specified in `PROJECT.md`.
- **Known issues:** No test files exist yet (`npm test` uses `--passWithNoTests` until Task 4/Phase 2 adds tests). `zod`, `.gitignore`, `.env.example`, and the `src/` subdirectories remain for upcoming Phase 1 tasks. Exact installed versions will be recorded in the next task.

## Starting decisions
- One Vercel serverless function; no database or login (small, achievable scope).
- Code, not the AI, verifies quotes and calculates the score (trust).
- Original text stays in the browser; only masked text is sent (privacy).
- LLM provider: Gemini API by default, to be confirmed by the team.

# Unblur: Tasks

`[ ]` pending, `[x]` done and verified.

## Phase 1: Setup
- [x] Create React + Vite + TypeScript project with Tailwind, Router and Vitest
- [x] Record installed versions in DEVLOG.md
- [x] Add folder structure, `.gitignore`, `.env.example`
- [x] Add types, Zod schema and sample messages

## Phase 2: Local rules
- [x] `mask.ts` with offset map and tests
- [x] `prescan.ts` (vague words, dates, budgets, counts) with tests

## Phase 3: Verification
- [x] `grounding.ts` with tests using mock AI responses
- [x] `conflicts.ts` with tests
- [x] `score.ts` and `brief.ts` with tests

## Phase 4: API
- [x] `api/analyze.ts`: input checks, system prompt, LLM call
- [x] Zod validation, one retry, 30 s timeout, error codes

## Phase 5: Core UI
- [x] Home page with limit and privacy notice
- [x] Review page: three panels, badges, quote highlighting
- [x] Editing, status change, checklist

## Phase 6: Output and fallback
- [x] Question list and copy/export modal
- [x] Local fallback when AI fails, with Retry

## Phase 7: Extras
- [x] Saved drafts drawer
- [x] About page

## Phase 8: Finish
- [x] Run all acceptance tests in PROJECT.md section 10
- [x] Mobile and accessibility check
- [x] README
- [x] "Clarify with options" in Client questions panel (`src/lib/clarify.ts`, tests, draft persistence, Undo, Copy questions/brief)
- [x] Client Reply (Part A), agreed-brief lock & drift recovery, Scope Guard (Part B), and Generate message (Part C)
- [ ] Deploy to Vercel and test the live link

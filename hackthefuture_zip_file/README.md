# Unblur

**From vague client messages to verified, editable project briefs.**

Built by **Team CodeWizards** for the **HackTheFuture Hackathon**.

Unblur turns one pasted client request into a reviewed, editable project brief that clearly separates what is **Confirmed**, what is **Unclear**, and what is **Missing** — without inventing facts or hiding uncertainty.

---

## Core principles

1. **Never invent facts.** Unsupported brief fields read exactly `To be confirmed`.
2. **Code verifies the AI.** Model output is treated as an untrusted suggestion; pure TypeScript code validates the schema, verifies every quote, downgrades unmatched/unsupported claims to `Unclear (unverified)`, flags conflicting dates or counts, and computes the completeness score.
3. **Browser-only original text.** Emails, phone numbers (including Indian `+91` / `9XXXXXXXXX`), URLs, and API-key-like strings are masked in the browser before calling `/api/analyze`.
4. **Human decision first.** Everything is editable, nothing is sent automatically, and if the AI is unavailable the app falls back to local rule-based checks with a Retry option.

---

## Architecture

```text
Original request (stays in browser)
        │
        ▼
Local masking & pre-scan  (src/lib/mask.ts, src/lib/prescan.ts)
        │  masked text only
        ▼
POST /api/analyze         (api/analyze.ts — Vercel serverless function)
        │  raw JSON suggestion (Zod-checked, 1 retry, 30 s timeout)
        ▼
Verification gate         (src/lib/grounding.ts, conflicts.ts, score.ts, brief.ts)
        │  verified quotes, original highlight spans, conflicts, score
        ▼
Review workspace          (/review — edit, highlight quotes, copy, local drafts)
```

### Folder structure

```text
api/
  analyze.ts             # Vercel serverless function (POST /api/analyze)
src/
  pages/                 # Home.tsx (/), Review.tsx (/review), About.tsx (/about)
  components/            # OriginalPanel, ReviewPanel, BriefPanel, Checklist,
                         # QuestionList, SavedDraftsDrawer, ExportModal, StatusBadge
  lib/                   # Pure logic: mask, prescan, grounding, conflicts,
                         # score, brief, storage
  shared/                # schema.ts (Zod) and types.ts
  data/                  # samples.ts
tests/                   # Vitest unit & acceptance tests
vercel.json              # SPA route rewrite for /review and /about
```

---

## Setup & commands

**Prerequisites:** Node.js 20+ and npm (tested on Node `v22.16.0`, npm `10.9.2`).

```bash
npm install
```

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite frontend dev server (uses local fallback if `/api/analyze` is not running) |
| `vercel dev` | Run frontend + `/api/analyze` serverless function together locally |
| `npm run build` | Strict TypeScript check (`src/` + `api/`) and Vite production build |
| `npm test` | Run all Vitest unit and acceptance tests |

---

## Environment variables

Copy `.env.example` to `.env` for local API testing with `vercel dev` (Vercel CLI reads `.env` for local serverless functions). **Never commit `.env` or `.env.local`.**

| Variable | Required | Default | Description |
|---|---|---|---|
| `LLM_API_KEY` | Yes (for AI) | — | Server-side API key sent only in the `x-goog-api-key` header |
| `LLM_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used by `api/analyze.ts` |

If `LLM_API_KEY` is absent or the service fails/times out, Unblur degrades gracefully to local rule-based fallback mode with zero fields marked Confirmed.

---

## Deploying to Vercel

1. Push this repository to GitHub (confirm `.env` / `.env.local` are ignored).
2. Import the repository in [Vercel](https://vercel.com/new) (Vite framework preset).
3. Add environment variables in **Project Settings → Environment Variables**:
   - `LLM_API_KEY` = your Gemini API key
   - `LLM_MODEL` = `gemini-3.5-flash-lite` (optional)
4. Deploy. `vercel.json` handles direct loads of `/review` and `/about` while leaving `/api/analyze` routed to the serverless function.
5. Verify all 7 acceptance scenarios on the live URL.

---

## AI & library disclosure

- **AI service:** Google Gemini REST API (`gemini-3.5-flash-lite` default), called solely server-side from `api/analyze.ts`. Client messages are wrapped in `<client_message>` delimiters and treated strictly as data, never instructions.
- **Libraries & toolchain (exact installed versions):**
  - `react@19.3.1`, `react-dom@19.3.1`
  - `react-router-dom@7.18.8`
  - `zod@4.6.7`
  - `tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`
  - `typescript@7.1.2`
  - `vite@8.4.6`, `@vitejs/plugin-react@6.4.0`
  - `vitest@5.1.2`
  - `@types/react@19.3.4`, `@types/react-dom@19.3.0`

---

## Known limitations

- **Pattern-based masking:** Emails, phone numbers, URLs, and API-key-like strings are masked locally, but **names, company names, and unstructured free-text personal details may not be caught**.
- **Human verification still required:** Quote verification proves a phrase exists in the client message, not that every nuance (e.g., negation or sarcasm) was interpreted correctly.
- **Date vs. duration conflicts:** The conflict detector compares calendar dates with calendar dates and durations with same-unit durations, but does not resolve a calendar date against a relative duration (e.g., `"15 January"` vs `"in 2 weeks"`).
- **Local storage only:** Saved drafts live under one versioned key (`unblur.drafts.v1`) in the current browser. There is no account, sync, or database.
- **Live API verification:** End-to-end tests in this repo cover the full serverless handler and pipeline with mocked `fetch`; live Gemini API verification runs once `LLM_API_KEY` is configured on `vercel dev` / Vercel.

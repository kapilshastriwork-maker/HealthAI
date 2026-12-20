# HealthAI

**Personal Clinical Intelligence** — a privacy-first, multi-agent personal medical records platform with a predictive clinical insights engine and a grounded streaming Chat Copilot.

> Informational clinical assistant — not a substitute for professional medical diagnosis.

## Features

- **Local-first medical vault** — every document, lab reading, medication, insight, and chat message lives in the browser's IndexedDB (`HealthAIVault` via Dexie). Zero Firestore, zero external database, zero server storage.
- **Upload once, structure forever** — drop a PDF or photo of a lab report or prescription; Agent 1 (Nemotron Vision) verifies and extracts it, Agents 2 & 3 SI-normalize, flag, and store it with report-date precedence.
- **Records Timeline & Vitals Dashboard** — filterable timeline with record inspector/delete, plus a dynamic vitals dashboard with reference ranges, Recharts sparklines, and a longitudinal trend modal.
- **Predictive Insights Engine** — 55 deterministic clinical rules evaluated against your profile and labs, synthesized with Nemotron into a Risk Radar, Diet & Lifestyle Action Plan, Recommended Screenings, and Positive Momentum. Always falls back to the deterministic rule engine (HTTP 200) if AI is unavailable.
- **Grounded Streaming Chat Copilot** — ask about trends across all historical reports, symptoms, diet, asthma/allergy precautions, or flagged labs. Answers stream token-by-token, cite exact `YYYY-MM-DD` dates and values, use backend KB guidance, and never miss older reports.
- **Clinical Knowledge Base Explorer** — 28 topics across 6 domains with instant search, domain filters, topic inspector, SI conversions, reference ranges, guidance, and insight rules.
- **Backup & restore** — export/import the entire vault as a Zod-validated JSON backup.

## 5-Agent Architecture

| Agent | Name | Where | Role |
| --- | --- | --- | --- |
| **Agent 1** | Document Verification & Extraction | `src/app/api/agents/verify-extract/route.ts`, `src/lib/agents/document-extraction.ts`, `src/lib/pdf/prepare-document.ts` | Gatekeeps non-medical documents and extracts labs/medications/metadata with strict Zod validation. Digital PDFs go straight to Nemotron Text via the embedded text layer; photos/scans use Nemotron Vision (optional separate `VISION_API_KEY`/`VISION_BASE_URL`). If the hosted image safety screening is unavailable, the browser automatically runs Tesseract.js OCR and retries in Nemotron Text `text_only` mode. |
| **Agent 2** | Vitals Organizer | `src/lib/agents/vitals-organizer.ts` | Deterministic KB normalization: alias resolution, canonical SI unit conversion, reference-range flagging, latest-by-`reportDate` snapshots, non-empty panel grouping. |
| **Agent 3** | Database Manager | `src/lib/agents/db-manager.ts` | Deterministic vault persistence: profile/BMI, commit receipts, report-date precedence, document deletion + snapshot recomputation, longitudinal series, chat context assembly, JSON backup/restore. |
| **Agent 4** | Predictive Insights | `src/lib/agents/insights-evaluator.ts`, `src/lib/agents/insights-schema.ts`, `src/app/api/agents/insights/route.ts` | Deterministic KB rule/trend evaluation (55 rules, preventive habits, recommended tests) + hybrid Nemotron synthesis with a guaranteed deterministic fallback and hash-keyed caching. |
| **Agent 5** | Chat Copilot | `src/app/api/agents/chat/route.ts`, `src/lib/agents/chat-schema.ts`, `src/lib/agents/chat-stream.ts`, `src/lib/agents/chat-client.ts` | Streaming grounded chat: embeds full longitudinal vault context + KB guidance in a strict 4-rule clinical prompt, streams UTF-8 text with `<think>` tag filtering, and falls back to a deterministic grounded summary without an API key. |

## Local-First Vault (IndexedDB, zero Firestore)

All personal records live in the browser database `HealthAIVault` (IndexedDB via Dexie). No Firestore, server database, or upload route is involved.

```text
src/lib/db/
├── dexie.ts            # 7 typed tables + SSR-safe lazy db singleton + medication active hook
├── schemas.ts          # Zod validation for vault JSON backup/restore
└── demo-patient.ts     # Jyoti (25 F) + 4 reports loaded out of chronological order
```

Tables: `userProfile`, `documents`, `biomarkerObservations` (longitudinal time-series), `medications`, `vitalsSnapshot` (latest by `reportDate`), `insightsCache`, and `chatMessages`.

Key behaviors:

- **Report-date precedence:** uploading an older report never overwrites newer vitals. Deleting a newer document recomputes snapshots and restores the next-latest value.
- **Deterministic flags:** raw names resolve through the KB; units convert to canonical SI units; flags are always computed from reference ranges (LLM flags are never trusted).
- **1-click demo patient:** the Home onboarding banner or `/profile` → **Load Demo Patient** loads Jyoti's 4 documents, 24 readings, 14 tracked vitals, and 2 medications. Older reports preserve 10 newer readings.
- **Backup/restore:** `exportVaultJson()` downloads all tables; `importVaultJson()` validates with Zod before an atomic replace, then recomputes snapshots and clears the insights cache.

## Domain-Organized Clinical Knowledge Base

Every clinical topic lives in one self-contained TypeScript module under `src/knowledge-base/domains/<domain>/`. A module holds the topic's aliases, canonical unit, SI conversion table, sex/default reference ranges, low/high/general guidance, tags, and predictive insight rules. Edit the module, then run `npm run verify:kb`.

```text
src/knowledge-base/
├── schema.ts                 # strict Zod schemas + inferred types
├── index.ts                  # parsed KB, alias resolution, unit conversion, flagging, search, prompt context
└── domains/
    ├── hematology/           # hemoglobin_rbc, wbc_differential, platelets_indices
    ├── metabolic/            # glucose_hba1c, lipid_profile, bmi_lifestyle
    ├── ophthalmology/        # glaucoma_myopia
    ├── respiratory/          # asthma_sinus
    ├── renal/                # kidney_function
    └── hepatic/              # liver_function
```

Stats: **28 topics · 25 biomarkers · 3 condition protocols · 55 insight rules** across 6 domains.

Engine exports from `src/knowledge-base`:

- `ALL_KB_TOPICS`, `KB_BY_ID`, `KB_STATS`, `PANEL_ORDER`, `getTopicsForPanel()`
- `resolveBiomarkerAlias()` — exact alias/ID matching with safe token-phrase fallback
- `convertToCanonicalUnit()` — normalized unit lookup with conversion warnings
- `evaluateBiomarkerFlag()` — deterministic sex/custom range flagging with inclusive critical thresholds
- `searchKnowledgeBase()` — instant search over names, aliases, tags, symptoms, diet, lifestyle, avoid lists, tests, and rules
- `getKBContextForPrompt()` — compact guidance slices for the Chat and Insights agents

## Predictive Insights Engine (Agent 4)

```text
src/lib/agents/insights-evaluator.ts   # data hash, longitudinal trends, KB rule evaluation, preventive habits, recommended tests
src/lib/agents/insights-schema.ts      # strict Zod payload schema, Nemotron system prompt, deterministic fallback builder
src/app/api/agents/insights/route.ts   # stateless POST endpoint (maxDuration = 60): hybrid synthesis with guaranteed fallback
src/lib/agents/insights-client.ts      # getOrGenerateInsights(): data-hash cache, in-flight dedupe, force refresh, client fallback
src/components/insights/InsightsDashboard.tsx  # flagship Predictive Health Radar UI
```

- **Stage 1 — Deterministic evaluation:** runs all 55 KB rules against the local vault (including derived conditions such as high myopia, prediabetes/diabetes, overweight), computes biomarker trends (first/previous/latest, deltas, `improving`/`stable`/`worsening`), preventive-habit groups, and a deduplicated, urgency-sorted test list.
- **Stage 2 — Hybrid synthesis:** `POST /api/agents/insights` asks Nemotron (`TEXT_MODEL`, temperature 0.2, strict JSON) to polish the briefing, validates with Zod, and merges back any deterministic risk rules, plan categories, tests, or positive trends the model omitted. Missing key / LLM error / invalid output always returns `200` with the deterministic fallback and a warning.
- **Cached orchestration:** `getOrGenerateInsights()` keys `db.insightsCache["latest"]` by data hash, keeps the engine mode (`nemotron_hybrid` or `rule_engine_fallback`) across cache hits, dedupes in-flight calls, and supports `forceRefresh`.
- **`/insights` dashboard:** empty-state onboarding, patient context strip, engine-mode badge, Refresh Analysis, 4 KPI tiles, executive briefing, Predictive Risk Radar (each card links to *Ask Copilot about this*), Daily Diet & Lifestyle Action Plan, Recommended Lab Tests & Screenings, and Positive Momentum.

## Grounded Streaming Chat Copilot (Agent 5)

```text
src/app/api/agents/chat/route.ts        # stateless streaming POST endpoint (maxDuration = 60)
src/lib/agents/chat-schema.ts           # request Zod schema, 4-rule clinical system prompt, deterministic fallback reply
src/lib/agents/chat-stream.ts           # incremental <think>/<thinking> tag filter for streamed chunks
src/lib/agents/chat-client.ts           # streamChatReply(), save/clear chat messages, cited-date extraction
src/components/home/CopilotWorkspace.tsx# live chat feed, quick prompts, streaming bubble, ?prompt= deep links
src/components/home/MarkdownMessage.tsx # react-markdown + remark-gfm rendering with styled tables/lists
src/components/home/HomeSnapshotCard.tsx# top flagged biomarkers + active medications snapshot
```

- **Context assembly (`assembleChatContext`)** — builds a complete payload for every question:
  - `patientProfile` — name, age, sex, BMI + category, vision, active conditions, intolerances, lifestyle.
  - `documentTimeline` — every stored document (`title`, `docType`, `facilityName`, `reportDate`) sorted `reportDate DESC`.
  - `longitudinalBiomarkers` — all readings grouped by `canonicalId`, sorted `reportDate DESC`, with `readings[]` (`reportDate`, `value`, `unit`, `flag`, `facilityName`), pre-computed `latestTwoDelta`, and `overallDelta` (diff + percentChange).
  - `activeMedications` — all extracted medications with dosage, frequency, report date, and active flag.
  - `knowledgeBaseGuidance` — KB slices from `searchKnowledgeBase(userQuery)` plus topics matching profile conditions and flagged biomarkers.
- **Streaming API (`POST /api/agents/chat`)** — accepts `{ messages, contextPayload }`, embeds the payload in a 4-rule clinical system prompt (longitudinal accuracy, KB grounding, Markdown formatting, safety footer), and streams `text/plain; charset=utf-8` from `TEXT_MODEL` (`temperature: 0.25`, `max_tokens: 1800`, `stream: true`). Reasoning tags are filtered incrementally so `<think>` blocks split across chunks never leak.
- **Graceful fallback** — without `NVIDIA_API_KEY` (or if the provider errors), the route streams a deterministic Markdown summary built from `contextPayload` (trend tables with exact dates/deltas, KB symptom/diet/precaution guidance, flagged biomarkers, medications, follow-up tests, safety footer).
- **Home Copilot UI** — Live Grounding Pill (`X reports · Y readings · KB connected`), persistent chat feed from `db.chatMessages`, Clear chat, quick prompt chips, Enter-to-send / Shift+Enter newline, streaming assistant bubble with typing indicator, and `/?prompt=...` deep links that auto-send questions from Vitals and Insights.

## Getting started

```bash
npm install
cp .env.example .env.local   # then add your NVIDIA API key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or the port shown by Next.js). Without `NVIDIA_API_KEY`, the app still runs: extraction and insights show deterministic fallbacks, the Chat Copilot answers from a deterministic grounded summary, and the sidebar status shows **Key needed** in amber.

### Environment variables (`.env.local`)

| Variable | Default | Notes |
| --- | --- | --- |
| `LLM_PROVIDER` | `NVIDIA NIM (Nemotron)` | Label for the active runtime provider, surfaced by `/api/health`. |
| `NVIDIA_API_KEY` | — | Server-side only. Never prefix with `NEXT_PUBLIC_`. Required for live AI synthesis/extraction. |
| `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` | NVIDIA NIM OpenAI-compatible inference endpoint. |
| `NVIDIA_VISION_MODEL` | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Vision model deployment name. |
| `NVIDIA_TEXT_MODEL` | `nvidia/nemotron-3.5-lightning-30b-a3b` | Text model deployment name. |
| `VISION_API_KEY` | falls back to `NVIDIA_API_KEY` | Optional separate Vision provider key (server-side only). |
| `VISION_BASE_URL` | falls back to `NVIDIA_BASE_URL` | Optional separate Vision OpenAI-compatible endpoint. |

## Architecture constraints

- **No Firestore, no external database.** Personal records live in browser IndexedDB via Dexie; clinical reference knowledge lives in typed TypeScript modules in this repo.
- **Stateless AI routes.** Next.js route handlers run as Vercel serverless functions (`maxDuration = 60`) and call the active OpenAI-compatible provider on demand.
- **Provider-agnostic LLM adapter.** `src/lib/ai-client.ts` imports `server-only`, reads the runtime provider settings, and exports `getAIClient()`, `isAIConfigured()`, `LLM_PROVIDER`, `VISION_MODEL`, and `TEXT_MODEL`. Agent routes depend only on these generic exports; changing providers is confined to this adapter and server-side environment variables.
- **Secrets stay server-side.** `src/lib/ai-client.ts` is the only place that reads `NVIDIA_API_KEY`. `/api/health` reports only the provider label, whether a key is configured, and model names.
- **SSR-safe client vault.** All IndexedDB/`window` access happens inside `"use client"` components and lazy Dexie helpers; server rendering never touches `indexedDB`.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Live Ask HealthAI Copilot (streaming chat, quick prompts, Markdown answers), multi-agent upload dropzone, Latest Vitals & Meds Snapshot, onboarding/demo banner |
| `/records` | Reactive medical timeline with collapsible uploader, filters/search, record inspector drawer, and delete |
| `/vitals` | Dynamic SI-normalized Vitals Dashboard with non-empty panels, sparklines, longitudinal trend modal, and *Ask Copilot about this* |
| `/insights` | Predictive Health Radar: executive briefing, Risk Radar (with *Ask Copilot about this*), Diet/Lifestyle Action Plan, Recommended Screenings, Positive Momentum |
| `/knowledge-base` | Interactive Clinical Knowledge Base Explorer (search, domain filters, topic inspector) |
| `/profile` | 3-step onboarding & profile manager, live BMI, demo loader, JSON export/import, vault reset |
| `/api/health` | Readiness probe (`provider`, `llmConfigured`, model names, timestamp) |
| `/api/agents/verify-extract` | Agent 1 verification/extraction — Nemotron Text on PDF text/OCR, Nemotron Vision on images, with `shouldFallbackToClientOcr` signal (`POST`, `maxDuration = 60`) |
| `/api/agents/insights` | Agent 4 hybrid insights synthesis with deterministic fallback (`POST`, `maxDuration = 60`) |
| `/api/agents/chat` | Agent 5 grounded streaming chat with deterministic fallback (`POST`, `maxDuration = 60`) |

## Verification

```bash
npm run verify:kb
npm run verify:agents
npm run verify:insights
npm run verify:chat
npx tsc --noEmit
npm run lint
npm run build
```

- `verify:kb` — 60 KB schema/content/conversion/flagging/search assertions.
- `verify:agents` — 43 pure, Agent 1 parser, and fake-indexeddb vault integration assertions.
- `verify:insights` — 31 deterministic rule/trend/fallback assertions.
- `verify:chat` — 26 longitudinal context, delta-math (Hemoglobin `10.9 → 11.5 → 12.2`, `latestTwoDelta.diff === 0.7`, `overallDelta.diff === 1.3`), KB matching (`symptoms of low RBC`, `asthma`), thinking-tag filter, and fallback assertions.

## Deploying to Vercel (1-click)

1. Push this repository to GitHub/GitLab/Bitbucket.
2. In Vercel, choose **Add New → Project** and import the repo. Framework preset **Next.js** is detected automatically — no build settings changes needed (`npm run build` runs `prebuild`, which copies `public/pdf.worker.min.mjs` from `pdfjs-dist`).
3. Add the environment variables from `.env.example` in **Project Settings → Environment Variables** — at minimum `NVIDIA_API_KEY` (and optionally `NVIDIA_BASE_URL`, `NVIDIA_VISION_MODEL`, `NVIDIA_TEXT_MODEL`, `LLM_PROVIDER`, `VISION_API_KEY`, `VISION_BASE_URL`).
4. Click **Deploy**. No database, Firestore, or persistent server storage is required; every user's vault stays in their own browser IndexedDB.

> The three AI routes set `maxDuration = 60`, which fits Vercel's Hobby/Pro function limits. Streaming chat responses are plain `text/plain; charset=utf-8` with `Cache-Control: no-cache, no-transform` and `X-Accel-Buffering: no` so they flush incrementally on Vercel's edge.

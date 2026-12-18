# QA Intelligence

A local-first, zero-cost QA intelligence workspace: upload requirements documents, extract requirements, generate scenarios and test cases, analyze coverage & risk, and export Excel/PDF reports. All AI runs on **your** machine via [Ollama](https://ollama.com). **No paid APIs. No cloud AI. No usage billing.**

## Stack

- Next.js 14 (App Router) · TypeScript · Tailwind · shadcn-style UI
- Prisma + SQLite (local file DB)
- Ollama (local LLM runtime) — default model `qwen2.5:7b`
- Recharts dashboards, ExcelJS & PDFKit exports
- PDF.js, Mammoth (document extraction)
- Zod (all AI responses are schema-validated)
- Vitest (unit) + Playwright (e2e)

## Prerequisites

1. Install Ollama: <https://ollama.com/download>
2. Start it: `ollama serve`
3. Pull the default model: `ollama pull qwen2.5:7b`
4. Node 18+

## Get started

```bash
npm install
npm run db:push     # creates prisma/dev.db
npm run dev         # http://localhost:3000
```

Configure the Ollama endpoint and active model on **Settings**. You can switch to any installed local model; QA Intelligence never downloads large models automatically.

## Workflow

1. **Projects** — create a project.
2. **Documents** — upload PDF/DOCX/MD/TXT; text is extracted and stored locally.
3. **Requirements** — on each document, run *Analyze requirements*.
4. **Clarity / Scenarios / Test cases / Risks** — generate per requirement.
5. **Coverage** — on each project, run coverage analysis.
6. **Reports** — review dashboards; export Excel, PDF, or JSON.

## Privacy & cost guarantees

- Documents stay on disk under `./uploads/` and in SQLite (`prisma/dev.db`).
- AI requests are sent **only** to the Ollama endpoint you configure (default `http://localhost:11434`).
- If Ollama is offline, AI features show a clear error with install/start instructions — there is no cloud fallback.
- No code path calls Anthropic, OpenAI, Gemini, or any other remote AI.

## Tests

```bash
npm test            # Vitest unit tests
npm run test:e2e    # Playwright e2e (starts the app; needs Supabase env vars)
```

Authenticated e2e runs create an ephemeral Supabase user with `SUPABASE_SERVICE_ROLE_KEY`, sign in through `/sign-in`, and clean up the user plus local workspace/upload artifacts afterward. Build first (`npx next build`) and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env` or CI secrets.

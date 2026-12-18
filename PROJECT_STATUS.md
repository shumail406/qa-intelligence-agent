# PROJECT_STATUS.md

_Last updated: 2026-12-18 — maintained per handover rule 13._

## Phase 1 — Architecture and Database Preparation — ✅ Done (PR [#1](https://github.com/shumail406/qa-intelligence-agent/pull/1))

### Completed in Phase 1

- Multitenant branch `feat/multitenant-postgres-migration` scoped and inspected.
- Both Prisma schemas (`prisma/schema.prisma` = postgresql, `prisma/schema.sqlite.prisma` = sqlite) confirmed byte-identical outside the `datasource` block. New models: `User`, `Workspace`, `WorkspaceMember`. `Project.workspaceId` nullable + indexed. `Setting` now `@@unique([workspaceId, key])` with nullable `workspaceId` so a NULL row = global default.
- Existing SQLite data accounted for: 3 projects, 6 documents, 15 requirements, 13 scenarios, 10 test cases, 10 risks, 3 analyses, 2 settings. Matches the handover inventory.
- Backup verified intact at `/Users/techcreatix/QA-Agent-Backup-20261214-234840` (`dev.db` + `uploads/`). Never to be modified or deleted.
- Orphan requirements confirmed: `REQ-001..REQ-004` all point at missing document `cmxn4mf8r0005jg9o53mt3wqm`. Four rows, one phantom doc. Phase 1 makes no changes to them.
- `src/lib/ai/provider.ts` rewritten to use `(workspaceId, key)` composite lookup with workspace → global (NULL) → env fallback. Backward compatible — every existing call site works without a `workspaceId` and continues to hit the global row.
- `src/lib/db.ts` extended with `WorkspaceContext` type, `WorkspaceAuthorizationError`, and `workspaceScope` / `assertWorkspaceOwns` helpers. Nothing wires these in yet — they are the shape Phase 3 will consume.
- `package.json` scripts tightened: `db:validate` runs `prisma validate` on both schemas; `schemas:diff` runs `node scripts/schemas-diff.mjs` to fail if the two schemas drift outside the `datasource` block.
- `.env.example` extended with commented placeholders for `DATABASE_URL` postgres variant and Supabase keys. No real secrets added anywhere.
- Phase 2+ plan documents written: `docs/MIGRATION_PLAN.md`, `docs/ROUTE_STRUCTURE.md`, `docs/API_SECURITY_AUDIT.md`.
- Vitest suite green. New test file `tests/unit/provider-settings.test.ts` covers the four-level fallback chain for both read and write paths.

## Phase 2a — SQLite schema roll-out + legacy seed — ✅ Done

- Added `User.role String @default("USER")` to both schemas; kept in sync (`schemas:diff` passes).
- Installed `tsx` devDep, added `"prisma": { "seed": "tsx prisma/seed.ts" }` and `db:seed` script.
- Wrote `prisma/seed.ts` — idempotent: upserts dev user `dev_local_user`, finds-or-creates "Legacy workspace", upserts owner membership, attaches every `workspaceId = NULL` project to the Legacy workspace. Fails loud if any project remains unassigned.
- Snapshotted `prisma/dev.db` to `prisma/dev.db.pre-phase2` before push (ignored by git).
- `npm run db:push:sqlite` — 23 ms, additive only, schema in sync.
- `npm run db:seed` — 1 user, 1 workspace, 1 owner member, **3 / 3 projects attached, 0 unassigned**. Pre-existing counts preserved exactly: 6 docs, 15 reqs, 13 scenarios, 10 tests, 10 risks, 3 analyses, 2 settings.
- `WorkspaceRole` and `PlatformRole` split in `src/lib/db.ts`; `WorkspaceContext` now carries both.
- Vitest green (26/26), typecheck clean.

## Phase 2b — Supabase Auth scaffolding — ✅ Done

- Installed `@supabase/supabase-js@^2.120.0` and `@supabase/ssr@^0.12.7`.
- `.env.example` renamed Supabase placeholders to `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (browser-reachable) plus server-only `SUPABASE_SERVICE_ROLE_KEY`.
- `src/lib/auth/supabase-server.ts` — `createSupabaseServerClient` (cookie-bound, Next.js 14 `getAll`/`setAll` pattern) and `createSupabaseServiceRoleClient` (bypasses RLS, server-only). Both read env lazily and throw `SupabaseConfigError` with a 503 mapping if misconfigured.
- `src/lib/auth/supabase-browser.ts` — `'use client'` factory for the browser client.
- `src/lib/auth/session.ts` — `AuthenticationError(401)`, `getSession()` (nullable), `requireSession()` (throws).
- `src/lib/auth/workspace.ts` — `requireWorkspace(workspaceId?)`: explicit workspace resolves by membership; omitted workspace picks the user's single membership or throws 400 on ambiguity; `PLATFORM_ADMIN` bypasses membership (role defaults to `MEMBER`).
- `src/lib/auth/route-helpers.ts` — `authErrorResponse` translates `AuthenticationError → 401`, `WorkspaceAuthorizationError → 403/400`, `SupabaseConfigError → 503`, unknown → 500. All bodies carry generic messages (no existence disclosure).
- `src/app/api/auth/sync/route.ts` — `POST` mirrors Supabase user into local `User`, creates a private workspace + OWNER membership on first call. Idempotent.
- Tests: 17 new cases across `session.test.ts`, `workspace.test.ts`, `route-helpers.test.ts`. Vitest 43/43 green.

## Phase 2c — Supabase env wiring + invitation plumbing — partial

### Backend (code-only, done)

- `Invitation` model on both Prisma schemas: unique `token`, `(workspaceId, status)` and `(email, status)` indexes, `expiresAt` + `acceptedAt`, cascade from `Workspace` and `User`.
- `src/lib/auth/invitations.ts` — `generateInvitationToken` (nanoid, 32 URL-safe chars), `invitationExpiry` (7 days), `isExpired` (boundary-inclusive).
- `POST/GET /api/invitations` — OWNER/ADMIN or PLATFORM_ADMIN only. Zod-validated body; email lower-cased before insert; GET hides `token` from list payloads so it can only appear once in the create response.
- `POST /api/invitations/accept` — requires Supabase session, verifies invitation is PENDING, not expired, matches the session email, then marks ACCEPTED in a single transaction alongside a `WorkspaceMember` upsert.
- Tests: 21 new cases across `invitations-helper`, `invitations-route`, `invitations-accept-route`. Suite now 64/64 green.

### Frontend + env (done this session)

- `.env` wired with Supabase project `qa-intelligence-agent` (ref `kujwgzshtrhwpqlgrfbw`, eu-west-1). File is gitignored twice (`.env` and `.env*`) and untracked.
- `db push` applied to SQLite dev with pre-push snapshot `prisma/dev.db.pre-phase2c`. Invitation table + 2 indexes + 2 cascade FKs created. Every existing row count preserved (1 user, 1 workspace, 1 member, 3 projects, 5 docs, 15 reqs, 13 scenarios, 10 tests, 10 risks, 3 analyses, 2 settings). `Invitation` starts at 0.
- `middleware.ts` — Supabase session refresh via `@supabase/ssr` + auth gate. Public prefixes: `/sign-in`, `/accept-invite`, `/api/auth`, `/_next`. Unauthenticated requests redirect to `/sign-in?next=…`. No-ops entirely when Supabase env is unset, so CI stays green.
- `src/app/(auth)/sign-in/page.tsx` — email + password form (shadcn `Card`/`Input`/`Button`/`Label`), sign-in + sign-up toggle. On success calls `/api/auth/sync` then `router.replace(next)`.
- `src/components/layout/app-chrome.tsx` — client wrapper that hides Sidebar + Topbar on `/sign-in` and `/accept-invite`. Root layout now defers to it.
- Smoke-tested in the built-in browser pane: signed up through Supabase Studio (auto-confirmed user), signed in, sync created workspace `"shumailfarid813's workspace"` with OWNER member, dashboard renders the 3 legacy projects (and all other seeded counts). No console errors.

### Still pending

- Seed update: create a first OWNER-role invitation for the signed-in user's email so an offline bootstrap can hand out memberships without the Supabase dashboard.
- `/accept-invite/[token]` page for invitees.
- Playwright: sign-in → sync → see legacy projects (port 3008).

## Phase 3c–3e — Documents, Requirements, Test Cases route security — ✅ Done

- Every remaining route handler is now behind `requireWorkspace()` and workspace-ownership checks (`assertWorkspaceOwns` / workspace-scoped `where` clauses):
  - `/api/documents` (GET list scoped through `project.workspaceId`, POST upload verifies project ownership), `/api/documents/[id]` (GET/DELETE ownership + OWNER/ADMIN for delete), `/api/documents/[id]/analyze` (ownership before AI call).
  - `/api/requirements` (GET list scoped), `/api/requirements/[id]` (GET ownership, DELETE OWNER/ADMIN + ownership), AI routes clarity/scenarios/test-cases/risks (ownership before AI call).
  - `/api/test-cases` (GET list scoped), `/api/test-cases/[id]` (GET ownership, DELETE OWNER/ADMIN + ownership), `/api/test-cases/[id]/review` (ownership before AI call).
- Document payload hygiene: list response omits `rawText` and `storedPath`; detail response omits `storedPath` (keeps `rawText`); nested `project.workspaceId` stripped from detail responses.
- Errors on all changed routes now flow through `authErrorResponse` (401/403/404/500 generic messages; no Prisma/AI internals verbatim).
- Tests: 50 new cases across `documents-route`, `documents-id-route`, `documents-analyze-route`, `requirements-route`, `requirements-ai-routes`, `test-cases-route`. Suite now 130/130 green; `tsc --noEmit` clean.
- Phase 3 cross-cutting follow-ups (AI-route rate limiting, AuditLog model + writes, page-level workspace scoping) finished in Phase 3f below.

## Phase 3f — Rate limiting, AuditLog, page-level workspace scoping — ✅ Done

- **Audit log model**: additive `AuditLog` model (`workspaceId`, `actorId`, `action`, `resourceType`, `resourceId?`, `metadata?`, `createdAt`, indexes on `(workspaceId, createdAt)` and `(resourceType, resourceId)`) on both `prisma/schema.prisma` and `prisma/schema.sqlite.prisma` (`schemas:diff` passes). SQLite pushed with pre-push snapshot `prisma/dev.db.pre-phase3` (gitignored); all pre-existing row counts preserved, `AuditLog` starts empty.
- **`src/lib/audit.ts`** — `recordAudit(actor, action, resourceType, resourceId?, metadata?)`; called by every mutating route handler after the mutation succeeds:
  - projects: create, delete, coverage analyze, summary report; documents: upload, delete, analyze; requirements: delete, clarity, scenarios, test-cases, risks; test-cases: delete, review; invitations: create, accept; settings: Ollama model/baseUrl update; auth sync: workspace creation.
- **`src/lib/rate-limit.ts`** — in-process per-(workspace,user) token bucket (default burst 8, 1 token / 10s refill, env-overridable via `AI_RATE_LIMIT_CAPACITY` / `AI_RATE_LIMIT_REFILL_INTERVAL_MS`). Wired into all AI-call routes: project coverage, project summary report, document analyze, requirement clarity/scenarios/test-cases/risks, test-case review, `/api/ollama/test`. `RateLimitError` (429 + `Retry-After`) handled by `authErrorResponse`.
- **`src/lib/auth/page-workspace.ts`** — `requirePageWorkspace()` resolves the active workspace for server components and redirects unauthenticated visitors to `/sign-in` (`AuthenticationError`), rethrowing other failures.
- **Page-level workspace scoping** — all server-component pages now filter/check ownership against the active workspace: `/` dashboard, `/projects/[id]` (plus coverage/risk lookups after ownership check), `/requirements`, `/requirements/[id]`, `/test-cases`, `/test-cases/[id]`, `/risks`, `/reports` (selected project must be in the workspace), `/documents/[id]`. Thin shell pages (`/projects`, `/documents`, `/settings`) read data through the now-guarded API routes, and middleware gates them when Supabase env is configured.
- **Tests**: new `audit.test.ts`, `rate-limit.test.ts`, `export-summary-route.test.ts`; extended `route-helpers.test.ts` (429 + Retry-After, 404 generic body); updated existing route test Prisma mocks for `auditLog`. Suite now **142/142 green** across 22 files; `npx tsc --noEmit` clean; `schemas:diff` passes; `npx next build` passes after fixing the pre-existing `/sign-in` `useSearchParams` prerender error with a Suspense boundary.
- No production PostgreSQL push or migration generated (awaits Phase 6 migration review/sign-off).

## Phase 4 — Route groups, workspace slugs, guard layouts — ✅ Done

- **Schema**: additive `Workspace.slug String? @unique` on both Prisma schemas (`schemas:diff` passes). Snapshot `prisma/dev.db.pre-phase4`; local SQLite pushed with `--accept-data-loss` (unique-constraint warning only; column new + nullable). Existing row counts preserved. Backfilled: `legacy-workspace`, `shumailfarid813s-workspace`, `shumail-farids-workspace`. No Postgres push.
- **Slug helpers**: `src/lib/workspaces/slug.ts` (`slugifyWorkspaceName`, `uniqueWorkspaceSlug`), `src/lib/workspaces/active.ts` (`workspaceSlugFromPath`, `workspacePath`, cookie/header constants), `src/lib/workspaces/client.ts` (`workspaceFetch` attaching `x-workspace-slug`), `scripts/backfill-workspace-slugs.ts` + `db:backfill:workspace-slugs` script.
- **Auth/workspace**: `src/lib/auth/ensure-workspace.ts` mirrors users and creates/backfills slugged workspaces; `requireWorkspace()` resolves explicit `workspaceId` → header slug → active-workspace cookie → single membership; `requireWorkspaceBySlug()` and `requirePlatformAdmin()` added; `requirePageWorkspace(slug)` + `requirePagePlatformAdmin()` in `page-workspace.ts`.
- **Routes**:
  - `(public)`: `/sign-in` (Suspense preserved; post-auth redirects straight to `/w/[slug]/…`), `/accept-invite/[token]` (session check, accept, redirect to workspace).
  - `(authenticated)/w/[workspaceSlug]/`: guard layout + dashboard, projects, documents, requirements, test-cases, risks, reports, settings; all links are workspace-prefixed; client fetches use `workspaceFetch`.
  - `(admin)/platform/`: guard layout + overview, workspaces, users, invitations read-only pages.
  - Root `/`: redirects to cookie workspace if still a member, otherwise default workspace; honors `?next=` for legacy bookmarks.
  - Middleware: `/api/*` unauthenticated returns JSON 401; legacy flat app paths 302 to `/w/[slug]/…` or `/?next=…`; sets `qa_workspace_slug` cookie when visiting `/w/[slug]/…`.
- **UI**: sidebar workspace switcher (multi-workspace) + platform-admin nav; settings `InvitationsPanel` (create invite, copy `/accept-invite/[token]` link, list status); new `GET /api/workspaces`; accept route returns `workspaceSlug` (lazily backfills slug if missing).
- **Tests**: extended `workspace.test.ts`; updated `invitations-accept-route.test.ts`; new `workspace-slug.test.ts`, `workspaces-route.test.ts`, `ensure-workspace.test.ts`; e2e specs moved to `/w/[workspaceSlug]/…` via `tests/e2e/workspace.ts` (`E2E_WORKSPACE_SLUG` override).
- **Verification**: `npm test` → **169/169 passed across 25 files**; `npx tsc --noEmit` clean; `npm run schemas:diff` passes; `npx next build` succeeds with the new route tree; `npx playwright test` → **10/10 passed** against an ephemeral Supabase user (created/cleaned up by the auth setup/teardown), covering dashboard, settings, theme, sidebar, legacy redirect, signed-out redirect/401, unknown workspace 404, project/doc upload journey, and workspace-scoped Excel/PDF/JSON downloads.

### Pending

- **Phase 5 — Secure upload storage.** Replace on-disk `uploads/` with Supabase Storage + signed URLs, bucket-per-workspace policy.
- **Phase 6 — Production provisioning.** Proper Prisma migrations against postgres (never `db push` in prod), environment hardening, secrets management, CI.
- Seed update to bootstrap an OWNER invitation for offline invite testing (still optional; UI can invite once signed in as OWNER).
- Platform-admin pages are intentionally read-only for now; admin mutations (role changes, workspace deletion, invitation revocation) are not implemented.

### Decisions resolved

- Workspace URL shape — path prefix `/w/[slug]/…` implemented per recommendation in `docs/ROUTE_STRUCTURE.md`; legacy URLs 302-redirect for one release.
- Platform admin modeling — `User.role` with `PLATFORM_ADMIN`; read-only `/platform` pages added.
- Legacy data seed — `Legacy workspace` (`legacy-workspace`) seeded and all pre-existing projects attached.

### Known issues / risks

- `dev` and `build` scripts both regenerate the same `@prisma/client`. Whichever ran last wins at runtime. `db:validate` catches drift; a single generation per boot would eliminate the race. (Current local client is SQLite; re-run `npm run db:generate:sqlite` after `npm run build` before local dev.)
- Unused deps `openai@^7.74.0` and `pdfjs-dist@^4.8.69` still in `package.json`. Removal queued for cleanup.
- `Setting` NULL + unique: PostgreSQL treats NULLs as distinct in unique constraints, so two global rows for the same `key` are theoretically possible via a race. Phase 6 postgres migration will add a partial unique index `WHERE workspace_id IS NULL`.
- Export downloads now fetch via `workspaceFetch()` (header-scoped) and save the returned blob, so they no longer depend on the active-workspace cookie and remain isolated across multi-workspace tabs.
- Slug assignment retries on unique-constraint races; the middleware now fails closed with `503` in production if Supabase env vars are missing (development/local bypass remains).
- `tests/e2e/auth.setup.ts` creates a temporary Supabase user, signs in through the UI, writes storage state/workspace slug, and `global-teardown.ts` removes the Supabase user plus local workspace/upload artifacts. E2E requires `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env`/CI secrets.

### Rules for Working (enforced every phase)

1. Backup is read-only. Never modify or delete `/Users/techcreatix/QA-Agent-Backup-20261214-234840`.
2. Never overwrite the production database.
3. No destructive Prisma migrations or `db push` without reviewing the migration plan.
4. Use the personal `shumail406` GitHub account only. No company account.
5. No secrets committed; `.env` is local-only.
6. Work in small phases. Tests after each phase. Keep this file updated.

# API_SECURITY_AUDIT.md

Every route handler under `src/app/api/` must pass a `WorkspaceContext` check before touching data. **Status (Phase 3 complete, Phase 4 route groups in place): all route files carry a `requireWorkspace` / `requireSession` guard and workspace-ownership checks; document payload hygiene, AI-route rate limiting, and the AuditLog model + writes are in place. Phase 4 adds `GET /api/workspaces` and header/cookie slug resolution in `requireWorkspace()`.**

Phase 4 additions: `GET /api/workspaces` requires a session and returns the caller's own memberships; `POST /api/invitations/accept` returns `workspaceSlug` for post-accept redirect; browser API calls attach `x-workspace-slug`, which takes precedence over the active-workspace cookie for concurrent workspace tabs. In production, middleware fails closed with `503` when Supabase env vars are missing; development retains the local bypass.

Legend for "Needed check":

- **A** — authenticated session required (any signed-in user)
- **M** — active user must be a member of the workspace that owns the resource
- **O** — active user must be an OWNER / ADMIN of the workspace (write-sensitive settings, delete)
- **P** — Platform Admin only
- **—** — public (none currently qualify)

## Routes

> The "Current check" column records the pre-Phase 3 baseline; every row below is now enforced as described in the status line above.

| # | Method | Path | Resource | Current check | Needed check | Notes |
|---|---|---|---|---|---|---|
| 1 | GET | `/api/ollama/status` | Ollama ping | none | A | Does not expose data, but no reason to be anonymous. |
| 2 | GET | `/api/ollama/models` | Ollama model list | none | A | Same. |
| 3 | POST | `/api/ollama/test` | Trial generation | none | A + M + O | Writing the active model is workspace-scoped. |
| 4 | GET | `/api/projects` | List projects | none | A + M (scoped to session's workspace) | Replace `findMany({})` with `findMany({ where: workspaceScope({}, ctx) })`. |
| 5 | POST | `/api/projects` | Create project | none | A + M | Insert with `workspaceId = ctx.workspaceId`. |
| 6 | GET | `/api/projects/[id]` | Project detail | none | A + M (assertWorkspaceOwns) | |
| 7 | PATCH/DELETE | `/api/projects/[id]` | Project mutate | none | A + O | |
| 8 | GET | `/api/projects/[id]/coverage` | Coverage report | none | A + M | Join through project → workspace. |
| 9 | GET | `/api/projects/[id]/export/excel` | Export | none | A + M | Returns binary with all project data. |
| 10 | GET | `/api/projects/[id]/export/json` | Export | none | A + M | |
| 11 | GET | `/api/projects/[id]/export/pdf` | Export | none | A + M | |
| 12 | GET | `/api/projects/[id]/export/summary` | Export | none | A + M | |
| 13 | GET | `/api/documents` | List docs | none | A + M (scoped) | Also stop returning `rawText` on list; detail only. |
| 14 | POST | `/api/documents` | Upload | none | A + M | Project must belong to workspace. |
| 15 | GET | `/api/documents/[id]` | Detail | none | A + M | **Stop returning `storedPath`.** |
| 16 | DELETE | `/api/documents/[id]` | Delete | none | A + O | Also delete the file on disk atomically. |
| 17 | POST | `/api/documents/[id]/analyze` | Extract reqs | none | A + M | |
| 18 | GET | `/api/requirements` | List reqs | none | A + M (scoped) | |
| 19 | GET/PATCH/DELETE | `/api/requirements/[id]` | Req detail | none | A + M / A + O | |
| 20 | POST | `/api/requirements/[id]/clarity` | AI call | none | A + M | |
| 21 | POST | `/api/requirements/[id]/scenarios` | AI call | none | A + M | |
| 22 | POST | `/api/requirements/[id]/test-cases` | AI call | none | A + M | |
| 23 | POST | `/api/requirements/[id]/risks` | AI call | none | A + M | |
| 24 | GET | `/api/test-cases` | List tests | none | A + M (scoped) | |
| 25 | GET/PATCH/DELETE | `/api/test-cases/[id]` | Test detail | none | A + M / A + O | |
| 26 | POST | `/api/test-cases/[id]/review` | AI review | none | A + M | |

(Row count is higher than 21 because the audit tracks each method; file count stays 21.)

## Cross-cutting changes

1. **Shared guard**: `src/lib/auth/require-workspace.ts` — reads Supabase session, resolves `workspaceId` from path/query/active workspace cookie, returns `WorkspaceContext` or throws `WorkspaceAuthorizationError`. ✅ Implemented as `src/lib/auth/workspace.ts` + `src/lib/auth/route-helpers.ts` (Phase 3a).
2. **Rate limiting**: add a per-user, per-workspace token-bucket on AI-call routes (clarity / scenarios / test-cases / risks / review / analyze / ollama/test / project coverage / project summary). Ollama is local so this is cost-free, but protects dev-laptop performance. ✅ Implemented in `src/lib/rate-limit.ts` (in-process token bucket, 429 + `Retry-After` through `authErrorResponse`), wired into every AI-call route (Phase 3f). Env knobs: `AI_RATE_LIMIT_CAPACITY`, `AI_RATE_LIMIT_REFILL_INTERVAL_MS`.
3. **Document payload hygiene**: `storedPath` and full `rawText` never leave the server to the client unless the caller is OWNER. Scrub at the response boundary. ✅ Implemented for list/detail document routes (Phase 3c).
4. **Error leakage**: never return Prisma errors verbatim. One generic `{ error: 'not found' }` for 404/403 to avoid existence disclosure. ✅ Route error paths go through `authErrorResponse`.
5. **Audit log**: every mutating route writes an `AuditLog` row (new model in Phase 3 schema) with actor user id, workspace id, action, resource id. ✅ `AuditLog` added to both Prisma schemas (additive, SQLite pushed) and `recordAudit` wired into all mutating routes (Phase 3f). Production Postgres migration awaits Phase 6 review.

Phase 3 is complete; page-level workspace scoping for server-component pages landed in Phase 3f via `requirePageWorkspace()`. Tests: unit coverage for guards/scoping/rate limiting/audit; Playwright auth pass remains in the e2e backlog.

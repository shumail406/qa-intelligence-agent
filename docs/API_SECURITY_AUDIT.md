# API_SECURITY_AUDIT.md

Every route handler under `src/app/api/` must pass a `WorkspaceContext` check before touching data. **Status (Phase 3c–3e): all route files now carry a `requireWorkspace` / `requireSession` guard and workspace-ownership checks; document payload hygiene is in place.** Remaining cross-cutting work: rate limiting and the AuditLog model (see below).

Legend for "Needed check":

- **A** — authenticated session required (any signed-in user)
- **M** — active user must be a member of the workspace that owns the resource
- **O** — active user must be an OWNER / ADMIN of the workspace (write-sensitive settings, delete)
- **P** — Platform Admin only
- **—** — public (none currently qualify)

## Routes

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
2. **Rate limiting**: add a per-user, per-workspace token-bucket on AI-call routes (clarity / scenarios / test-cases / risks / review / analyze / ollama/test). Ollama is local so this is cost-free, but protects dev-laptop performance. ⏳ Pending.
3. **Document payload hygiene**: `storedPath` and full `rawText` never leave the server to the client unless the caller is OWNER. Scrub at the response boundary. ✅ Implemented for list/detail document routes (Phase 3c).
4. **Error leakage**: never return Prisma errors verbatim. One generic `{ error: 'not found' }` for 404/403 to avoid existence disclosure. ✅ Route error paths go through `authErrorResponse`.
5. **Audit log**: every mutating route writes an `AuditLog` row (new model in Phase 3 schema) with actor user id, workspace id, action, resource id. ⏳ Pending (schema change).

Phase 3 lands these in one PR, grouped by resource. Tests: a Playwright pass per resource that an unauthenticated and cross-workspace user receives 401 / 403 respectively.

# PROJECT_STATUS.md

_Last updated: 2026-12-15 — maintained per handover rule 13._

## Phase 1 — Architecture and Database Preparation (in progress)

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

### Pending

- **Phase 2 — Supabase Auth integration.** Install `@supabase/supabase-js` + `@supabase/ssr`, wire sign-in / sign-up / sign-out, mirror `auth.users` into local `User` rows, seed a "Legacy workspace" that owns the 3 existing projects, add Platform Admin role, build invite-only onboarding.
- **Phase 3 — API security pass.** All 21 route handlers listed in `docs/API_SECURITY_AUDIT.md` get an auth guard + workspace-ownership check. Documents must also stop leaking `storedPath` and raw text to anyone with the ID.
- **Phase 4 — Route-group restructuring.** Move pages into `(public)` and `(authenticated)/[workspaceSlug]/…` per `docs/ROUTE_STRUCTURE.md`.
- **Phase 5 — Secure upload storage.** Replace on-disk `uploads/` with Supabase Storage + signed URLs, bucket-per-workspace policy.
- **Phase 6 — Production provisioning.** Proper Prisma migrations against postgres (never `db push` in prod), environment hardening, secrets management, CI.

### Decisions open (none block Phase 1)

- Workspace URL shape — path prefix `/w/[slug]/…` vs subdomain vs single-default-workspace redirect. Recommendation + trade-offs in `docs/ROUTE_STRUCTURE.md`. Awaits sign-off.
- Platform admin modeling — `role String @default("USER")` on `User`, vs separate `PlatformAdmin` table. Recommendation: field on `User`.
- Legacy data seed — one workspace called "Legacy workspace" owned by a seeded dev user. Not seeded yet; waits until Phase 2 runs `db push`.

### Known issues / risks

- No Playwright run this phase. The dev SQLite database hasn't been pushed yet, so the running app can't exercise the new models. Deferred to Phase 2 along with the seed.
- `dev` and `build` scripts both regenerate the same `@prisma/client`. Whichever ran last wins at runtime. `db:validate` catches drift; a single generation per boot would eliminate the race.
- Unused deps `openai@^7.74.0` and `pdfjs-dist@^4.8.69` still in `package.json`. Removal queued for Phase 2 cleanup.
- `Setting` NULL + unique: PostgreSQL treats NULLs as distinct in unique constraints, so two global rows for the same `key` are theoretically possible via a race. Phase 2 will add a partial unique index `WHERE workspace_id IS NULL` in the postgres migration.

### Rules for Working (enforced every phase)

1. Backup is read-only. Never modify or delete `/Users/techcreatix/QA-Agent-Backup-20261214-234840`.
2. Never overwrite the production database.
3. No destructive Prisma migrations or `db push` without reviewing the migration plan.
4. Use the personal `shumail406` GitHub account only. No company account.
5. No secrets committed; `.env` is local-only.
6. Work in small phases. Tests after each phase. Keep this file updated.

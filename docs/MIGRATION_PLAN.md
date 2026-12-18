# MIGRATION_PLAN.md

Phase-by-phase plan for moving from single-user SQLite to multi-tenant, invite-only. No destructive step runs without explicit sign-off.

## Backups

- Source of truth for pre-migration state: `/Users/techcreatix/QA-Agent-Backup-20261214-234840` (dev.db + uploads/).
- Backup is read-only. A second snapshot is taken immediately before each `db push` in local dev.

## Phase 2 — SQLite schema roll-out and legacy seed

### 2.1 Local SQLite schema push (non-destructive on dev data)

```bash
npm run db:validate
npm run schemas:diff
cp prisma/dev.db prisma/dev.db.pre-phase2
npm run db:push:sqlite
```

All new columns are nullable or defaulted, so existing rows survive:

| Model | Phase 2 columns | Default |
|---|---|---|
| `Project` | `workspaceId` | `NULL` (back-filled in 2.3) |
| `Setting` | `workspaceId` | `NULL` (treated as global default) |
| `User`, `Workspace`, `WorkspaceMember` | — | new tables, empty |

### 2.2 Dev seed script

Add `prisma/seed.ts` (idempotent). Run via `tsx prisma/seed.ts`:

1. Create (or find) `User` row for the local developer. `User.id` is a string so it can hold `auth.uid()`; for local dev before Supabase is wired, generate a stable cuid and keep it.
2. Create (or find) a `Workspace` called "Legacy workspace" owned by that user.
3. Create a `WorkspaceMember` with `role = "OWNER"`.
4. Update every `Project` where `workspaceId IS NULL` to belong to the Legacy workspace.
5. Leave `Setting` rows with `workspaceId IS NULL` (they remain global defaults).

### 2.3 Orphan requirement cleanup — deferred, requires sign-off

```sql
-- Preview only, no mutation yet
SELECT id, refCode, documentId FROM Requirement
WHERE documentId IS NOT NULL
  AND documentId NOT IN (SELECT id FROM Document);
```

Four rows: `REQ-001..REQ-004`. Plan on sign-off: `UPDATE Requirement SET documentId = NULL WHERE id IN (…);`. Zero deletes. Content and traceability of the requirements themselves are preserved.

### 2.4 Supabase Auth bootstrap

- Add `@supabase/supabase-js` and `@supabase/ssr` to deps. Remove unused `openai` and `pdfjs-dist` at the same time.
- Server-only client reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` from env.
- On sign-up / first sign-in: a route-handler `/api/auth/sync` mirrors `auth.users.id` into `User.id`, creates the user's private workspace, assigns them `OWNER` membership. Idempotent.
- No user may bypass invite in production; local dev may skip the invite check behind `NODE_ENV === 'development'`.

## Phase 3 — API security (see `docs/API_SECURITY_AUDIT.md`)

Every handler loads a `WorkspaceContext` via a server helper that reads the Supabase session cookie, resolves the active workspace, and 403s otherwise. Workspace-scoped queries use the `workspaceScope` helper in `src/lib/db.ts`. Direct-by-id queries use `assertWorkspaceOwns` after the lookup.

## Phase 4 — Route groups and workspace URLs (see `docs/ROUTE_STRUCTURE.md`)

- Additive `Workspace.slug String? @unique` on both schemas; push to local SQLite after snapshot `prisma/dev.db.pre-phase4`, then backfill existing rows with `npm run db:backfill:workspace-slugs`. No Postgres push.
- Pages moved into `(public)`, `(authenticated)/w/[workspaceSlug]/…`, and `(admin)/platform/…` with guard layouts. Root `/` resolves the default workspace; middleware 302s legacy flat paths.
- API workspace resolution now honors `x-workspace-slug` from workspace-aware browser calls before the active-workspace cookie. `POST /api/invitations/accept` returns `workspaceSlug` (generating a slug if absent) so the invite page can route straight into the workspace.
- New APIs: `GET /api/workspaces` (membership switcher list + platform role).

## Phase 6 — Production PostgreSQL

- Create a real Prisma migration folder (`prisma/migrations/...`) off the postgres schema. **Never** `db push` in prod.
- Add a partial unique index that `@@unique` cannot express:

```sql
CREATE UNIQUE INDEX setting_global_key_unique
  ON "Setting"(key)
  WHERE workspace_id IS NULL;
```

This closes the NULL-equality loophole where two global rows for the same key could coexist.

- Secrets live in the hosting platform, never in-repo.

## Rollback

Every destructive step has a rollback:

| Step | Rollback |
|---|---|
| `db push` on dev SQLite | `cp prisma/dev.db.pre-phase2 prisma/dev.db && npm run db:generate:sqlite` |
| Seed script | Re-run; idempotent. Manual delete if needed. |
| Orphan cleanup | Restore pre-cleanup snapshot. |
| Supabase user mirror | Delete the `User` row (cascades membership). Supabase auth stays intact. |
| Postgres migration | `prisma migrate resolve --rolled-back <name>` and restore from the hosting platform's point-in-time snapshot. |

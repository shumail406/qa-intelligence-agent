# ROUTE_STRUCTURE.md

**Status: implemented in Phase 4** using the recommended path-prefix design below.

## Today

Flat App Router pages, all single-user:

```
src/app/
  page.tsx                  (dashboard)
  projects/                 (list + detail)
  requirements/             (list + detail)
  test-cases/               (list + detail)
  documents/                (list + detail)
  reports/
  analytics/
  settings/
  api/                      (21 routes, no auth)
```

## Phase 4 target

Three route groups:

```
src/app/
  (public)/
    sign-in/
    accept-invite/[token]/
  (authenticated)/
    [workspaceSlug]/
      page.tsx              (workspace dashboard)
      projects/
      requirements/
      test-cases/
      documents/
      reports/
      analytics/
      settings/
  (admin)/
    platform/
      invitations/
      users/
      workspaces/
  api/                      (middleware guards every route)
```

`(authenticated)/layout.tsx` resolves the Supabase session, loads workspace membership, and provides `WorkspaceContext` through server components. `(public)` and `(admin)` have their own guard layouts.

## Three options for the workspace URL

| | Path prefix `/w/[slug]/…` | Subdomain `{slug}.app` | Default-workspace-redirect |
|---|---|---|---|
| Bookmarks | Break (one-time fix) | Break hard | Keep today's URLs |
| Multi-workspace per user | Clean switch via URL | Clean, isolation at DNS | Awkward switcher |
| SSL / DNS cost | None | Wildcard cert, DNS entries | None |
| Local dev | Works out of the box | Needs `*.localhost` + hosts file | Works out of the box |
| Security posture | Share one origin | Origin isolation (stronger) | Share one origin |
| Implementation cost | Low | High | Lowest |

## Recommendation

**Path prefix `/w/[workspaceSlug]/…`**, with `/` redirecting the signed-in user to their most recent workspace.

- Cheapest to ship. One middleware check, `params.workspaceSlug` everywhere.
- Multi-workspace per user is first-class the day Phase 2 enables it.
- Easy to generate shareable links to specific projects within specific workspaces.
- Subdomain isolation can be added later when real multi-tenant scale demands it; moving `/w/acme/` → `acme.app/` is cosmetic and won't change internal auth flow.

Trade-off accepted: existing bookmarks break once. Mitigation: keep `/projects/[id]` style URLs working for one release as 302 redirects to the signed-in user's default workspace.

## Implemented in Phase 4

- `Workspace.slug` (nullable, unique) added to both Prisma schemas; existing SQLite workspaces backfilled via `npm run db:backfill:workspace-slugs`. Code lazily generates slugs for newly created workspaces.
- Route groups:
  - `src/app/(public)/sign-in/` and `src/app/(public)/accept-invite/[token]/`
  - `src/app/(authenticated)/w/[workspaceSlug]/…` (guard layout + every page calls `requirePageWorkspace(params.workspaceSlug)`)
  - `src/app/(admin)/platform/…` (`overview`, `workspaces`, `users`, `invitations`; layout + each page calls `requirePagePlatformAdmin()`)
- `/` redirects signed-in users to their cookie-selected workspace (if still a member) or default workspace, creating one via `/api/auth/sync` helpers when needed.
- Legacy flat URLs (`/projects`, `/documents`, …) 302-redirect in middleware to `/w/[cookieSlug]/…`, or to `/?next=…` so the root resolver can pick the default workspace while preserving the target path.
- Browser API calls send `x-workspace-slug` via `workspaceFetch()`; `requireWorkspace()` resolves explicit `workspaceId` → header slug → active-workspace cookie → single-membership fallback.
- Sidebar has a multi-workspace switcher (from `GET /api/workspaces`) and a Platform-admin section; settings includes an invitations panel; `/accept-invite/[token]` accepts and redirects into the joined workspace.
- Report exports are fetched through `workspaceFetch()` and downloaded as blobs, so they stay isolated per tab/workspace.
- Playwright runs against an ephemeral Supabase user created/cleaned up by `tests/e2e/auth.setup.ts` / `global-teardown.ts`; set `E2E_WORKSPACE_SLUG` to skip the generated workspace lookup.

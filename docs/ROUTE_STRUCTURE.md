# ROUTE_STRUCTURE.md

Decision needed before Phase 4 restructuring. **Recommendation at the bottom.**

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

Awaiting sign-off before Phase 4.

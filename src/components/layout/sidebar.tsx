'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  ListChecks,
  ClipboardList,
  ShieldAlert,
  BarChart3,
  Settings,
  Sparkles,
  LogOut,
  Building2,
  Users,
  Mail,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createSupabaseBrowserClient } from '@/lib/auth/supabase-browser';
import {
  workspacePath,
  workspaceSlugFromPath,
} from '@/lib/workspaces/active';

const workspaceNav = [
  { path: '', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/projects', label: 'Projects', icon: FolderKanban },
  { path: '/documents', label: 'Documents', icon: FileText },
  { path: '/requirements', label: 'Requirements', icon: ListChecks },
  { path: '/test-cases', label: 'Test Cases', icon: ClipboardList },
  { path: '/risks', label: 'Risks', icon: ShieldAlert },
  { path: '/reports', label: 'Reports', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const platformNav = [
  { path: '/platform', label: 'Overview', icon: Shield, exact: true },
  { path: '/platform/workspaces', label: 'Workspaces', icon: Building2 },
  { path: '/platform/users', label: 'Users', icon: Users },
  { path: '/platform/invitations', label: 'Invitations', icon: Mail },
];

type Profile = { name: string | null; email: string };
type WorkspaceOption = { id: string; name: string; slug: string; role: string };

function initial(label: string): string {
  const trimmed = label.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export function Sidebar() {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const slug = workspaceSlugFromPath(pathname);
  const onPlatform = pathname.startsWith('/platform');
  const currentWorkspace = slug
    ? workspaces.find((w) => w.slug === slug) ?? null
    : null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser();
        if (cancelled || !data.user) return;
        const metaName = data.user.user_metadata?.name;
        setProfile({
          name: typeof metaName === 'string' && metaName.trim() ? metaName.trim() : null,
          email: data.user.email ?? '',
        });
      } catch {
        // Supabase env missing — skip profile UI silently.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/workspaces', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setWorkspaces(Array.isArray(data.workspaces) ? data.workspaces : []);
        setPlatformAdmin(data.platformRole === 'PLATFORM_ADMIN');
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onLogout() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // ignore; we still want to land on /sign-in
    }
    router.replace('/sign-in');
    router.refresh();
  }

  return (
    <aside className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col">
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <Sparkles className="h-5 w-5 text-primary" />
        <span className="font-semibold">QA Intelligence</span>
      </div>

      {!onPlatform ? (
        workspaces.length > 1 ? (
          <div className="border-b px-3 py-2">
            <label
              htmlFor="workspace-switcher"
              className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
            >
              Workspace
            </label>
            <select
              id="workspace-switcher"
              value={slug ?? ''}
              onChange={(event) => {
                if (event.target.value) {
                  const suffix = pathname.match(/^\/w\/[^/]+(\/.*)?$/)?.[1] ?? '';
                  router.push(workspacePath(event.target.value, suffix));
                  router.refresh();
                }
              }}
              className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm"
            >
              {!slug ? <option value="">Select workspace…</option> : null}
              {workspaces.map((w) => (
                <option key={w.id} value={w.slug}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
        ) : currentWorkspace ? (
          <div className="truncate border-b px-4 py-2 text-xs text-muted-foreground">
            {currentWorkspace.name}
          </div>
        ) : null
      ) : null}

      <nav className="flex-1 space-y-1 p-3">
        {onPlatform
          ? platformNav.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.path
                : pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })
          : workspaceNav.map((item) => {
              const Icon = item.icon;
              const base = slug ? `/w/${encodeURIComponent(slug)}` : '';
              const href = slug ? workspacePath(slug, item.path) : item.path || '/';
              const active = slug
                ? item.path === ''
                  ? pathname === base
                  : pathname.startsWith(`${base}${item.path}`)
                : false;
              return (
                <Link
                  key={item.path || 'dashboard'}
                  href={href}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

        {platformAdmin ? (
          <div className="pt-2">
            <div className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Platform
            </div>
            <Link
              href={onPlatform ? '/' : '/platform'}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {onPlatform ? (
                <LayoutDashboard className="h-4 w-4" />
              ) : (
                <Shield className="h-4 w-4" />
              )}
              {onPlatform ? 'Back to workspace' : 'Platform admin'}
            </Link>
          </div>
        ) : null}
      </nav>
      <div className="space-y-3 border-t p-3">
        {profile ? (
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
              {initial(profile.name ?? profile.email)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium" title={profile.name ?? profile.email}>
                {profile.name || profile.email}
              </div>
              {profile.name ? (
                <div className="truncate text-xs text-muted-foreground" title={profile.email}>
                  {profile.email}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <button
          type="button"
          onClick={onLogout}
          disabled={signingOut}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-wait disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? 'Signing out…' : 'Log out'}
        </button>
        <div className="text-[11px] text-muted-foreground">
          100% local · Powered by Ollama
        </div>
      </div>
    </aside>
  );
}

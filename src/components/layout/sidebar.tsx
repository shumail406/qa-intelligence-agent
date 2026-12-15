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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createSupabaseBrowserClient } from '@/lib/auth/supabase-browser';

const nav = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/projects', label: 'Projects', icon: FolderKanban },
  { href: '/documents', label: 'Documents', icon: FileText },
  { href: '/requirements', label: 'Requirements', icon: ListChecks },
  { href: '/test-cases', label: 'Test Cases', icon: ClipboardList },
  { href: '/risks', label: 'Risks', icon: ShieldAlert },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

type Profile = { name: string | null; email: string };

function initial(label: string): string {
  const trimmed = label.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signingOut, setSigningOut] = useState(false);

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
      <nav className="flex-1 space-y-1 p-3">
        {nav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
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

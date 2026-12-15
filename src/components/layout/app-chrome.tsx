'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

const CHROMELESS_PREFIXES = ['/sign-in', '/accept-invite'];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const isChromeless = CHROMELESS_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );

  if (isChromeless) return <>{children}</>;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-x-hidden p-6">{children}</main>
      </div>
    </div>
  );
}

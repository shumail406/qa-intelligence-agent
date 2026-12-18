import { requirePagePlatformAdmin } from '@/lib/auth/page-workspace';

export const dynamic = 'force-dynamic';

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePagePlatformAdmin();
  return <div className="space-y-6">{children}</div>;
}

import { requirePageWorkspace } from '@/lib/auth/page-workspace';

export const dynamic = 'force-dynamic';

/**
 * Guard + context boundary for every workspace-scoped page. Invalid or
 * foreign slugs 404 here before nested pages run; pages still resolve the
 * context themselves via `requirePageWorkspace(params.workspaceSlug)`.
 */
export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { workspaceSlug: string };
}) {
  await requirePageWorkspace(params.workspaceSlug);
  return <>{children}</>;
}

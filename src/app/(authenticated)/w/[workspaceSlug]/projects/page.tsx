import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { ProjectsView } from './projects-view';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage({
  params,
}: {
  params: { workspaceSlug: string };
}) {
  await requirePageWorkspace(params.workspaceSlug);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Projects</h1>
        <p className="text-sm text-muted-foreground">
          A project groups documents, requirements, scenarios and test cases.
        </p>
      </div>
      <ProjectsView workspaceSlug={params.workspaceSlug} />
    </div>
  );
}

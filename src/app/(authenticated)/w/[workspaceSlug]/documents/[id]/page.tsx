import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePageWorkspace } from '@/lib/auth/page-workspace';
import { workspacePath } from '@/lib/workspaces/active';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AnalyzeRequirementsButton } from './analyze-button';
import { formatBytes } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function DocumentPage({
  params,
}: {
  params: { workspaceSlug: string; id: string };
}) {
  const ctx = await requirePageWorkspace(params.workspaceSlug);
  const ws = (path: string) => workspacePath(params.workspaceSlug, path);
  const doc = await prisma.document.findUnique({
    where: { id: params.id },
    include: {
      project: true,
      requirements: { orderBy: { refCode: 'asc' } },
    },
  });
  if (!doc || doc.project.workspaceId !== ctx.workspaceId) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{doc.fileName}</h1>
          <p className="text-sm text-muted-foreground">
            Uploaded {new Date(doc.createdAt).toLocaleString()} ·{' '}
            {formatBytes(doc.sizeBytes)} ·{' '}
            <Link href={ws(`/projects/${doc.project.id}`)} className="underline">
              {doc.project.name}
            </Link>
          </p>
        </div>
        <AnalyzeRequirementsButton documentId={doc.id} hasRequirements={doc.requirements.length > 0} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Extracted text</CardTitle>
            <CardDescription>
              {doc.rawText.length.toLocaleString()} characters. Scroll to review the content the
              model will analyze.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[600px] overflow-auto rounded-md border bg-muted/30 p-3 text-xs">
              {doc.rawText || '(no text extracted)'}
            </pre>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Requirements derived</CardTitle>
            <CardDescription>
              {doc.requirements.length === 0
                ? 'Run Analyze requirements to extract requirements from this file.'
                : `${doc.requirements.length} requirement${doc.requirements.length === 1 ? '' : 's'} extracted.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {doc.requirements.map((r) => (
              <Link
                key={r.id}
                href={ws(`/requirements/${r.id}`)}
                className="block rounded-md border p-2 text-sm hover:border-primary"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{r.refCode}</span>
                  <Badge variant="outline">{r.priority}</Badge>
                </div>
                <div className="font-medium">{r.title}</div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

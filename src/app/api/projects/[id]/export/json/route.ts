import { NextResponse } from 'next/server';
import { buildProjectSummary } from '@/lib/reports/summary';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const summary = await buildProjectSummary(params.id);
  if (!summary) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(JSON.stringify(summary, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="qa-report-${summary.project.name.replace(/[^\w.-]+/g, '_')}.json"`,
    },
  });
}

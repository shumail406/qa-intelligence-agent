import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { buildProjectSummary } from '@/lib/reports/summary';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  let summary;
  try {
    const ctx = await requireWorkspace();
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);
    summary = await buildProjectSummary(params.id);
    if (!summary) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }
  } catch (err) {
    return authErrorResponse(err);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'QA Intelligence (local)';
  wb.created = new Date();

  const overview = wb.addWorksheet('Overview');
  overview.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 40 },
  ];
  overview.addRows([
    { metric: 'Project', value: summary.project.name },
    { metric: 'Description', value: summary.project.description ?? '' },
    { metric: 'Documents', value: summary.totals.documents },
    { metric: 'Requirements', value: summary.totals.requirements },
    { metric: 'Scenarios', value: summary.totals.scenarios },
    { metric: 'Test cases', value: summary.totals.testCases },
    { metric: 'Risks', value: summary.totals.risks },
    { metric: 'Link coverage %', value: summary.coveragePercent },
    { metric: 'AI coverage score', value: summary.aiCoverageScore ?? 'n/a' },
    { metric: 'Risk score', value: summary.riskScore },
    { metric: 'Avg clarity', value: summary.avgClarity ?? 'n/a' },
    { metric: 'Avg test review', value: summary.avgReview ?? 'n/a' },
  ]);
  overview.getRow(1).font = { bold: true };

  const reqs = wb.addWorksheet('Requirements');
  reqs.columns = [
    { header: 'Ref', key: 'ref', width: 12 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Clarity', key: 'clarity', width: 10 },
    { header: 'Tests', key: 'tests', width: 8 },
    { header: 'Risks', key: 'risks', width: 8 },
    { header: 'Description', key: 'description', width: 80 },
  ];
  for (const r of summary.requirements) {
    reqs.addRow({
      ref: r.refCode,
      title: r.title,
      category: r.category,
      priority: r.priority,
      clarity: r.clarityScore ?? '',
      tests: r.testCases.length,
      risks: r.risks.length,
      description: r.description,
    });
  }
  reqs.getRow(1).font = { bold: true };

  const tcs = wb.addWorksheet('Test Cases');
  tcs.columns = [
    { header: 'Ref', key: 'ref', width: 12 },
    { header: 'Requirement', key: 'req', width: 14 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Type', key: 'type', width: 14 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Objective', key: 'objective', width: 60 },
    { header: 'Preconditions', key: 'preconditions', width: 40 },
    { header: 'Steps', key: 'steps', width: 80 },
    { header: 'Expected', key: 'expected', width: 60 },
    { header: 'Review score', key: 'review', width: 12 },
  ];
  for (const r of summary.requirements) {
    for (const t of r.testCases) {
      tcs.addRow({
        ref: t.refCode,
        req: r.refCode,
        title: t.title,
        type: t.type,
        priority: t.priority,
        objective: t.objective,
        preconditions: t.preconditions,
        steps: t.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
        expected: t.expected,
        review: t.reviewScore ?? '',
      });
    }
  }
  tcs.getRow(1).font = { bold: true };
  tcs.eachRow((row) => {
    row.alignment = { wrapText: true, vertical: 'top' };
  });

  const risks = wb.addWorksheet('Risks');
  risks.columns = [
    { header: 'Requirement', key: 'req', width: 14 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Likelihood', key: 'likelihood', width: 14 },
    { header: 'Description', key: 'description', width: 60 },
    { header: 'Mitigation', key: 'mitigation', width: 60 },
  ];
  for (const r of summary.requirements) {
    for (const rk of r.risks) {
      risks.addRow({
        req: r.refCode,
        category: rk.category,
        severity: rk.severity,
        likelihood: rk.likelihood,
        description: rk.description,
        mitigation: rk.mitigation,
      });
    }
  }
  risks.getRow(1).font = { bold: true };
  risks.eachRow((row) => {
    row.alignment = { wrapText: true, vertical: 'top' };
  });

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="qa-report-${summary.project.name.replace(/[^\w.-]+/g, '_')}.xlsx"`,
    },
  });
}

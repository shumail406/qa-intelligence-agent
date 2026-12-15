import { NextResponse } from 'next/server';
import PDFDocument from 'pdfkit';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { buildProjectSummary, type ReportSummary } from '@/lib/reports/summary';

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

  const buffer = await renderPdf(summary);
  const body = new Uint8Array(buffer);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="qa-report-${summary.project.name.replace(/[^\w.-]+/g, '_')}.pdf"`,
    },
  });
}

function renderPdf(summary: NonNullable<ReportSummary>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Cover
    doc.fontSize(26).text('QA Intelligence Report', { align: 'left' });
    doc.moveDown(0.3);
    doc.fontSize(16).fillColor('#444').text(summary.project.name);
    if (summary.project.description) {
      doc.moveDown(0.3).fontSize(11).fillColor('#666').text(summary.project.description);
    }
    doc.moveDown(1).fontSize(10).fillColor('#999').text(`Generated ${new Date().toLocaleString()} · local-first, powered by Ollama`);
    doc.moveDown(1).fillColor('#000');

    // Key metrics
    doc.fontSize(14).fillColor('#000').text('Key metrics');
    doc.moveDown(0.3);
    const metrics: Array<[string, string | number]> = [
      ['Documents', summary.totals.documents],
      ['Requirements', summary.totals.requirements],
      ['Scenarios', summary.totals.scenarios],
      ['Test cases', summary.totals.testCases],
      ['Risks', summary.totals.risks],
      ['Link-based coverage', `${summary.coveragePercent}%`],
      ['AI coverage score', summary.aiCoverageScore == null ? '—' : `${summary.aiCoverageScore}%`],
      ['Risk score', `${summary.riskScore}/100`],
      ['Avg clarity', summary.avgClarity ?? '—'],
      ['Avg test review', summary.avgReview ?? '—'],
    ];
    for (const [k, v] of metrics) {
      doc.fontSize(11).fillColor('#444').text(`${k}: `, { continued: true }).fillColor('#000').text(String(v));
    }
    if (summary.aiCoverageSummary) {
      doc.moveDown(0.5).fontSize(11).fillColor('#444').text('Coverage summary:');
      doc.fillColor('#000').text(summary.aiCoverageSummary);
    }

    // Requirements
    doc.addPage();
    doc.fontSize(14).fillColor('#000').text('Requirements');
    doc.moveDown(0.5);
    for (const r of summary.requirements) {
      if (doc.y > 720) doc.addPage();
      doc.fontSize(12).fillColor('#000').text(`${r.refCode} · ${r.title}`);
      doc
        .fontSize(10)
        .fillColor('#666')
        .text(`Category: ${r.category}   Priority: ${r.priority}   Clarity: ${r.clarityScore ?? '—'}/100`);
      doc.moveDown(0.2).fontSize(10).fillColor('#222').text(r.description, { align: 'left' });
      doc.moveDown(0.5);
    }

    // Test cases
    doc.addPage();
    doc.fontSize(14).fillColor('#000').text('Test cases');
    doc.moveDown(0.5);
    for (const r of summary.requirements) {
      for (const t of r.testCases) {
        if (doc.y > 700) doc.addPage();
        doc.fontSize(12).fillColor('#000').text(`${t.refCode} · ${t.title}`);
        doc
          .fontSize(10)
          .fillColor('#666')
          .text(`Linked to ${r.refCode} · ${t.type} · ${t.priority}` + (t.reviewScore != null ? ` · Review ${t.reviewScore}/100` : ''));
        doc.moveDown(0.1).fontSize(10).fillColor('#444').text('Objective:', { continued: true }).fillColor('#000').text(` ${t.objective}`);
        doc.fontSize(10).fillColor('#444').text('Preconditions:', { continued: true }).fillColor('#000').text(` ${t.preconditions || 'None.'}`);
        doc.fontSize(10).fillColor('#444').text('Steps:');
        t.steps.forEach((s, i) => {
          doc.fontSize(10).fillColor('#000').text(`  ${i + 1}. ${s}`);
        });
        doc.fontSize(10).fillColor('#444').text('Expected:', { continued: true }).fillColor('#000').text(` ${t.expected}`);
        doc.moveDown(0.6);
      }
    }

    // Risks
    doc.addPage();
    doc.fontSize(14).fillColor('#000').text('Risks');
    doc.moveDown(0.5);
    for (const r of summary.requirements) {
      for (const rk of r.risks) {
        if (doc.y > 720) doc.addPage();
        doc
          .fontSize(11)
          .fillColor('#000')
          .text(`[${rk.severity.toUpperCase()}] ${rk.category} — ${r.refCode}`);
        doc.fontSize(10).fillColor('#444').text(`Likelihood: ${rk.likelihood}`);
        doc.fontSize(10).fillColor('#000').text(rk.description);
        doc.fontSize(10).fillColor('#444').text('Mitigation:', { continued: true }).fillColor('#000').text(` ${rk.mitigation}`);
        doc.moveDown(0.4);
      }
    }

    doc.end();
  });
}

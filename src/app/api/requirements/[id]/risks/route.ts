import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { analyzeRisk } from '@/lib/ai/modules/risk-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const req = await prisma.requirement.findUnique({ where: { id: params.id } });
  if (!req) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const report = await analyzeRisk({
      refCode: req.refCode,
      title: req.title,
      description: req.description,
      category: req.category,
      priority: req.priority,
    });
    await prisma.riskItem.deleteMany({ where: { requirementId: req.id } });
    const created = await prisma.$transaction(
      report.risks.map((r) =>
        prisma.riskItem.create({
          data: {
            requirementId: req.id,
            category: r.category,
            severity: r.severity,
            likelihood: r.likelihood,
            description: r.description,
            mitigation: r.mitigation,
          },
        }),
      ),
    );
    return NextResponse.json({ risks: created, summary: report.summary, overallRiskScore: report.overallRiskScore });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

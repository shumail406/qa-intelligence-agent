import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { validateClarity } from '@/lib/ai/modules/clarity-validator';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const req = await prisma.requirement.findUnique({ where: { id: params.id } });
  if (!req) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const report = await validateClarity({
      refCode: req.refCode,
      title: req.title,
      description: req.description,
    });
    await prisma.requirement.update({
      where: { id: req.id },
      data: {
        clarityScore: report.score,
        clarityNotes: JSON.stringify(report),
      },
    });
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

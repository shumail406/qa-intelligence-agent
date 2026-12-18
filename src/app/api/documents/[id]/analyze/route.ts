import { NextResponse } from 'next/server';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { consumeAiRateLimit } from '@/lib/rate-limit';
import { analyzeRequirements } from '@/lib/ai/modules/requirement-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const ctx = await requireWorkspace();
    const doc = await prisma.document.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        projectId: true,
        rawText: true,
        project: { select: { workspaceId: true } },
      },
    });
    assertWorkspaceOwns(doc?.project, ctx);
    if (doc!.rawText.trim().length < 40) {
      return NextResponse.json(
        { error: 'Document text is too short to analyze (need ≥ 40 characters).' },
        { status: 400 },
      );
    }

    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const result = await analyzeRequirements(doc!.rawText);
    // Clear previous requirements derived from this document to avoid duplicates
    await prisma.requirement.deleteMany({ where: { documentId: doc!.id } });
    const existingCount = await prisma.requirement.count({ where: { projectId: doc!.projectId } });
    const created = await prisma.$transaction(
      result.requirements.map((r, i) =>
        prisma.requirement.create({
          data: {
            projectId: doc!.projectId,
            documentId: doc!.id,
            refCode: r.refCode || `REQ-${String(existingCount + i + 1).padStart(3, '0')}`,
            title: r.title,
            description: r.description,
            category: r.category,
            priority: r.priority,
            source: r.source,
          },
        }),
      ),
    );
    await recordAudit(ctx, 'document.analyze', 'document', doc!.id, {
      created: created.length,
    });
    return NextResponse.json({
      summary: result.summary,
      created: created.length,
      requirements: created.map((r) => ({ id: r.id, refCode: r.refCode, title: r.title })),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

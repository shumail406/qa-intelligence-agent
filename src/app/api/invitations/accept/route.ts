import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireSession } from '@/lib/auth/session';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { isExpired } from '@/lib/auth/invitations';
import { ensureWorkspaceSlug } from '@/lib/auth/ensure-workspace';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const acceptSchema = z.object({
  token: z.string().min(16).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid body' }, { status: 400 });
    }

    const session = await requireSession();

    const invitation = await prisma.invitation.findUnique({
      where: { token: parsed.data.token },
      include: {
        workspace: { select: { name: true, slug: true } },
      },
    });
    if (!invitation) {
      return NextResponse.json({ error: 'invitation not found' }, { status: 404 });
    }
    if (invitation.status === 'ACCEPTED') {
      return NextResponse.json({ error: 'already accepted' }, { status: 409 });
    }
    if (invitation.status === 'REVOKED') {
      return NextResponse.json({ error: 'invitation revoked' }, { status: 410 });
    }
    if (isExpired(invitation.expiresAt)) {
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'EXPIRED' },
      });
      return NextResponse.json({ error: 'invitation expired' }, { status: 410 });
    }
    if (invitation.email.toLowerCase() !== session.email.toLowerCase()) {
      return NextResponse.json({ error: 'email mismatch' }, { status: 403 });
    }

    // Mirror the user defensively — /api/auth/sync normally handles this on
    // first sign-in, but the user may be accepting an invite before visiting
    // the sync endpoint.
    await prisma.user.upsert({
      where: { id: session.userId },
      update: { email: session.email },
      create: { id: session.userId, email: session.email },
    });

    await prisma.$transaction([
      prisma.workspaceMember.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: session.userId,
          },
        },
        update: { role: invitation.role },
        create: {
          workspaceId: invitation.workspaceId,
          userId: session.userId,
          role: invitation.role,
        },
      }),
      prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      }),
    ]);

    const workspaceSlug = await ensureWorkspaceSlug({
      id: invitation.workspaceId,
      name: invitation.workspace.name,
      slug: invitation.workspace.slug,
    });

    await recordAudit(
      { workspaceId: invitation.workspaceId, userId: session.userId },
      'invitation.accept',
      'invitation',
      invitation.id,
    );

    return NextResponse.json({
      workspaceId: invitation.workspaceId,
      workspaceSlug,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

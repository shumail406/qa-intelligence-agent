import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma, WorkspaceAuthorizationError } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import {
  generateInvitationToken,
  invitationExpiry,
} from '@/lib/auth/invitations';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase()),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
  workspaceId: z.string().min(1).optional(),
});

function assertCanManageInvites(ctx: {
  role: string;
  platformRole: string;
}): void {
  if (ctx.platformRole === 'PLATFORM_ADMIN') return;
  if (ctx.role === 'OWNER' || ctx.role === 'ADMIN') return;
  throw new WorkspaceAuthorizationError();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'invalid body', details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = await requireWorkspace(parsed.data.workspaceId);
    assertCanManageInvites(ctx);

    const invitation = await prisma.invitation.create({
      data: {
        email: parsed.data.email,
        token: generateInvitationToken(),
        workspaceId: ctx.workspaceId,
        role: parsed.data.role,
        invitedById: ctx.userId,
        expiresAt: invitationExpiry(),
      },
      select: {
        id: true,
        email: true,
        role: true,
        token: true,
        workspaceId: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ invitation }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

const listSchema = z.object({
  status: z.enum(['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED']).optional(),
  workspaceId: z.string().min(1).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = listSchema.safeParse({
      status: searchParams.get('status') ?? undefined,
      workspaceId: searchParams.get('workspaceId') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'invalid query', details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = await requireWorkspace(parsed.data.workspaceId);
    assertCanManageInvites(ctx);

    const where = parsed.data.status
      ? { workspaceId: ctx.workspaceId, status: parsed.data.status }
      : { workspaceId: ctx.workspaceId };

    const invitations = await prisma.invitation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ invitations });
  } catch (err) {
    return authErrorResponse(err);
  }
}

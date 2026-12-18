import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSession } from '@/lib/auth/session';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { ensureUserWorkspace } from '@/lib/auth/ensure-workspace';

export const dynamic = 'force-dynamic';

/**
 * Mirror the current Supabase user into the local User table and ensure
 * they have at least one workspace (with a URL slug). Idempotent — safe to
 * call on every sign-in page completion, cheap after the first.
 *
 * Response:
 *   { userId, workspaceId, workspaceSlug, created }  on success
 *   { error: '…' }                                   on 401 / 503 / 500
 */
export async function POST() {
  try {
    const session = await requireSession();
    const result = await ensureUserWorkspace(session);
    return NextResponse.json(result);
  } catch (err) {
    return authErrorResponse(err);
  }
}

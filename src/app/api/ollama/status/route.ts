import { NextResponse } from 'next/server';
import { getProvider, getActiveModel } from '@/lib/ai/provider';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const ctx = await requireWorkspace();
    const provider = await getProvider(ctx.workspaceId);
    const [status, model] = await Promise.all([
      provider.checkConnection(),
      getActiveModel(ctx.workspaceId),
    ]);
    return NextResponse.json({ ...status, model });
  } catch (err) {
    // Auth errors bubble as 401/403. Provider connection errors stay as a
    // soft 200 with { connected: false } so the UI can show a banner.
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number'
    ) {
      return authErrorResponse(err);
    }
    return NextResponse.json(
      { connected: false, error: err instanceof Error ? err.message : String(err) },
      { status: 200 },
    );
  }
}

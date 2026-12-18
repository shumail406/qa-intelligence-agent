import { NextResponse } from 'next/server';
import { getProvider } from '@/lib/ai/provider';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { consumeAiRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const ctx = await requireWorkspace();
    consumeAiRateLimit(ctx.userId, ctx.workspaceId);
    const provider = await getProvider(ctx.workspaceId);
    const started = Date.now();
    const res = await provider.generate(
      'Reply with exactly: QA Intelligence online.',
      { temperature: 0, maxTokens: 24 },
    );
    return NextResponse.json({
      ok: true,
      model: res.model,
      latencyMs: Date.now() - started,
      sample: res.text.trim().slice(0, 200),
    });
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number'
    ) {
      return authErrorResponse(err);
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 200 },
    );
  }
}

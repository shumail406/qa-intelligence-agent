import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getProvider,
  setActiveModel,
  setActiveBaseUrl,
  getActiveModel,
  getActiveBaseUrl,
} from '@/lib/ai/provider';
import { requireWorkspace, assertWorkspaceAdmin } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const ctx = await requireWorkspace();
    const provider = await getProvider(ctx.workspaceId);
    const [models, current, baseUrl] = await Promise.all([
      provider.listModels(),
      getActiveModel(ctx.workspaceId),
      getActiveBaseUrl(ctx.workspaceId),
    ]);
    return NextResponse.json({ models, current, baseUrl });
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
      { models: [], error: err instanceof Error ? err.message : String(err) },
      { status: 200 },
    );
  }
}

const bodySchema = z.object({
  model: z.string().min(1).optional(),
  baseUrl: z.string().url().optional(),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireWorkspace();
    assertWorkspaceAdmin(ctx);

    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.message }, { status: 400 });
    }
    if (parsed.data.model) await setActiveModel(parsed.data.model, ctx.workspaceId);
    if (parsed.data.baseUrl)
      await setActiveBaseUrl(parsed.data.baseUrl, ctx.workspaceId);
    const [current, baseUrl] = await Promise.all([
      getActiveModel(ctx.workspaceId),
      getActiveBaseUrl(ctx.workspaceId),
    ]);
    await recordAudit(ctx, 'settings.update', 'setting', null, {
      model: parsed.data.model ?? null,
      baseUrlChanged: Boolean(parsed.data.baseUrl),
    });
    return NextResponse.json({ ok: true, current, baseUrl });
  } catch (err) {
    return authErrorResponse(err);
  }
}

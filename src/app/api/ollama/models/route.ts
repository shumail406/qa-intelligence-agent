import { NextResponse } from 'next/server';
import { getProvider, setActiveModel, setActiveBaseUrl, getActiveModel, getActiveBaseUrl } from '@/lib/ai/provider';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const provider = await getProvider();
    const [models, current, baseUrl] = await Promise.all([
      provider.listModels(),
      getActiveModel(),
      getActiveBaseUrl(),
    ]);
    return NextResponse.json({ models, current, baseUrl });
  } catch (err) {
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
  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  if (parsed.data.model) await setActiveModel(parsed.data.model);
  if (parsed.data.baseUrl) await setActiveBaseUrl(parsed.data.baseUrl);
  const [current, baseUrl] = await Promise.all([getActiveModel(), getActiveBaseUrl()]);
  return NextResponse.json({ ok: true, current, baseUrl });
}

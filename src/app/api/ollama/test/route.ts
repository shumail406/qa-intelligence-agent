import { NextResponse } from 'next/server';
import { getProvider } from '@/lib/ai/provider';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const provider = await getProvider();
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
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 200 });
  }
}

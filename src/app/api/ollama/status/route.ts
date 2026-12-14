import { NextResponse } from 'next/server';
import { getProvider, getActiveModel } from '@/lib/ai/provider';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const provider = await getProvider();
    const [status, model] = await Promise.all([provider.checkConnection(), getActiveModel()]);
    return NextResponse.json({ ...status, model });
  } catch (err) {
    return NextResponse.json(
      { connected: false, error: err instanceof Error ? err.message : String(err) },
      { status: 200 },
    );
  }
}

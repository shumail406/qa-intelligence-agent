import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const document = await prisma.document.findUnique({
    where: { id: params.id },
    include: { project: { select: { id: true, name: true } } },
  });
  if (!document) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ document });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const doc = await prisma.document.findUnique({ where: { id: params.id } });
  if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await prisma.document.delete({ where: { id: params.id } });
  await fs.unlink(doc.storedPath).catch(() => {});
  return NextResponse.json({ ok: true });
}

import { NextResponse } from 'next/server';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { nanoid } from 'nanoid';
import { prisma, assertWorkspaceOwns } from '@/lib/db';
import { requireWorkspace } from '@/lib/auth/workspace';
import { authErrorResponse } from '@/lib/auth/route-helpers';
import { recordAudit } from '@/lib/audit';
import { ensureUploadsDir, extractText, UnsupportedFileTypeError } from '@/lib/documents/extract';

const MIN_EXTRACTED_CHARS = 40;

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const ctx = await requireWorkspace();
    const url = new URL(req.url);
    const projectId = url.searchParams.get('projectId') ?? undefined;
    const documents = await prisma.document.findMany({
      where: {
        project: { workspaceId: ctx.workspaceId },
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        projectId: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
        project: { select: { id: true, name: true } },
        _count: { select: { requirements: true } },
      },
    });
    return NextResponse.json({ documents });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireWorkspace();
    const form = await req.formData();
    const projectId = String(form.get('projectId') ?? '').trim();
    const file = form.get('file');
    if (!projectId) return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'file is required' }, { status: 400 });
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, workspaceId: true },
    });
    assertWorkspaceOwns(project, ctx);

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length === 0) {
      return NextResponse.json({ error: 'File is empty.' }, { status: 400 });
    }
    if (bytes.length > 25 * 1024 * 1024) {
      return NextResponse.json({ error: 'File exceeds 25 MB limit.' }, { status: 413 });
    }

    let extract;
    try {
      extract = await extractText(bytes, file.name, file.type);
    } catch (err) {
      if (err instanceof UnsupportedFileTypeError) {
        return NextResponse.json({ error: err.message }, { status: 415 });
      }
      return NextResponse.json(
        {
          error: `Failed to extract text: ${err instanceof Error ? err.message : String(err)}`,
        },
        { status: 422 },
      );
    }
    if (extract.text.trim().length < MIN_EXTRACTED_CHARS) {
      return NextResponse.json(
        {
          error: `Extracted text is too short (${extract.text.trim().length} chars). Needs at least ${MIN_EXTRACTED_CHARS} to analyze.`,
        },
        { status: 422 },
      );
    }

    const uploadsDir = await ensureUploadsDir();
    const safeName = `${nanoid(10)}-${file.name.replace(/[^\w.\-]+/g, '_')}`;
    const storedPath = path.join(uploadsDir, safeName);
    await fs.writeFile(storedPath, bytes);

    const document = await prisma.document.create({
      data: {
        projectId,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: bytes.length,
        storedPath,
        rawText: extract.text,
      },
    });

    await recordAudit(ctx, 'document.upload', 'document', document.id, {
      fileName: document.fileName,
      sizeBytes: document.sizeBytes,
      projectId,
    });

    return NextResponse.json({
      document: {
        id: document.id,
        fileName: document.fileName,
        sizeBytes: document.sizeBytes,
        pages: extract.pages,
        method: extract.method,
        textLength: extract.text.length,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

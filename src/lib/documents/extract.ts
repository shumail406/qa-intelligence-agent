import { promises as fs } from 'node:fs';
import path from 'node:path';

export type ExtractResult = {
  text: string;
  pages?: number;
  method: 'pdf' | 'docx' | 'text' | 'markdown';
};

export class UnsupportedFileTypeError extends Error {
  constructor(public readonly fileName: string, public readonly mimeType?: string) {
    super(
      `Unsupported file type: "${fileName}"${mimeType ? ` (${mimeType})` : ''}. Allowed: PDF, DOCX, Markdown, TXT.`,
    );
    this.name = 'UnsupportedFileTypeError';
  }
}

export async function extractText(
  buffer: Buffer,
  fileName: string,
  mimeType?: string,
): Promise<ExtractResult> {
  const ext = path.extname(fileName).toLowerCase();
  const mt = (mimeType || '').toLowerCase();

  if (ext === '.pdf' || mt === 'application/pdf') return extractPdf(buffer);
  if (ext === '.docx' || mt.includes('officedocument.wordprocessingml')) return extractDocx(buffer);
  if (ext === '.md' || ext === '.markdown' || mt === 'text/markdown') {
    return { text: buffer.toString('utf8'), method: 'markdown' };
  }
  if (ext === '.txt' || mt === 'text/plain') {
    return { text: buffer.toString('utf8'), method: 'text' };
  }
  throw new UnsupportedFileTypeError(fileName, mimeType);
}

async function extractDocx(buffer: Buffer): Promise<ExtractResult> {
  const mammoth = (await import('mammoth')).default;
  const result = await mammoth.extractRawText({ buffer });
  return { text: result.value ?? '', method: 'docx' };
}

async function extractPdf(buffer: Buffer): Promise<ExtractResult> {
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  const result = await parser.getText();
  return {
    text: result.text ?? '',
    pages: result.total ?? undefined,
    method: 'pdf',
  };
}

export async function ensureUploadsDir(): Promise<string> {
  const dir = path.join(process.cwd(), 'uploads');
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

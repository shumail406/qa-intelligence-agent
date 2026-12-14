import { describe, it, expect } from 'vitest';
import { extractText } from '@/lib/documents/extract';

describe('extractText', () => {
  it('reads plain text', async () => {
    const r = await extractText(Buffer.from('Hello world'), 'spec.txt', 'text/plain');
    expect(r.text).toBe('Hello world');
    expect(r.method).toBe('text');
  });

  it('reads markdown', async () => {
    const r = await extractText(Buffer.from('# Title\n\nBody'), 'spec.md');
    expect(r.text).toContain('Title');
    expect(r.method).toBe('markdown');
  });

  it('rejects unsupported file extensions with a clear error', async () => {
    await expect(extractText(Buffer.from('plain'), 'spec.unknown')).rejects.toThrow(
      /Unsupported file type/,
    );
  });

  it('rejects unsupported MIME types even when extension is absent', async () => {
    await expect(
      extractText(Buffer.from('plain'), 'noext', 'application/octet-stream'),
    ).rejects.toThrow(/Unsupported file type/);
  });
});

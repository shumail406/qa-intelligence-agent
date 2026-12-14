import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { OllamaProvider } from '@/lib/ai/ollama-provider';
import { AIProviderError } from '@/lib/ai/types';

const originalFetch = globalThis.fetch;

describe('OllamaProvider', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('reports connection details on checkConnection', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url.endsWith('/api/version'))
        return Promise.resolve(
          new Response(JSON.stringify({ version: '0.1.42' }), { status: 200 }),
        );
      return Promise.resolve(
        new Response(
          JSON.stringify({
            models: [
              {
                name: 'qwen2.5:7b',
                size: 1234,
                modified_at: '2025-01-01T00:00:00Z',
                details: { parameter_size: '7B', family: 'qwen' },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    });

    const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', defaultModel: 'qwen2.5:7b' });
    const s = await p.checkConnection();
    expect(s.connected).toBe(true);
    expect(s.version).toBe('0.1.42');
    expect(s.availableModels?.[0].name).toBe('qwen2.5:7b');
  });

  it('reports offline cleanly when fetch throws', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error('ECONNREFUSED'),
    );
    const p = new OllamaProvider({ baseUrl: 'http://localhost:11434' });
    const s = await p.checkConnection();
    expect(s.connected).toBe(false);
    expect(s.error).toMatch(/ECONNREFUSED/);
  });

  it('throws a CONNECTION error when generate cannot reach Ollama', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error('fetch failed'),
    );
    const p = new OllamaProvider();
    await expect(p.generate('hi')).rejects.toBeInstanceOf(AIProviderError);
  });

  it('extracts JSON even when the model returns code fences', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      new Response(
        JSON.stringify({
          response: '```json\n{ "ok": true, "n": 3 }\n```',
          total_duration: 1_000_000,
        }),
        { status: 200 },
      ),
    );
    const p = new OllamaProvider();
    const schema = z.object({ ok: z.boolean(), n: z.number() });
    const out = await p.generateStructured('prompt', schema);
    expect(out).toEqual({ ok: true, n: 3 });
  });
});

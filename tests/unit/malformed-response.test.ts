import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { OllamaProvider } from '@/lib/ai/ollama-provider';
import { AIProviderError } from '@/lib/ai/types';

const originalFetch = globalThis.fetch;

describe('OllamaProvider malformed responses', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('throws a VALIDATION error after two attempts if response does not match schema', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      () =>
        Promise.resolve(
          new Response(JSON.stringify({ response: '{"not":"matching"}' }), { status: 200 }),
        ),
    );
    const schema = z.object({ required: z.string() });
    const p = new OllamaProvider();
    await expect(p.generateStructured('x', schema)).rejects.toMatchObject({
      code: 'VALIDATION',
    });
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('throws MODEL error with pull hint when Ollama returns 404', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      new Response('model "x" not found', { status: 404 }),
    );
    const p = new OllamaProvider();
    await expect(p.generate('x', { model: 'missing:1b' })).rejects.toMatchObject({
      code: 'MODEL',
    });
  });

  it('returns a clean CONNECTION error that mentions the actual baseUrl', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error('ECONNREFUSED'),
    );
    const p = new OllamaProvider({ baseUrl: 'http://127.0.0.1:65111' });
    try {
      await p.generate('x');
      expect.unreachable('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(AIProviderError);
      expect((err as Error).message).toContain('http://127.0.0.1:65111');
    }
  });

  it('parses JSON even when prose precedes/follows it', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      new Response(
        JSON.stringify({
          response: 'Sure, here you go:\n{ "answer": 42 }\nThanks.',
        }),
        { status: 200 },
      ),
    );
    const schema = z.object({ answer: z.number() });
    const p = new OllamaProvider();
    const out = await p.generateStructured('x', schema);
    expect(out).toEqual({ answer: 42 });
  });
});

import { z } from 'zod';
import {
  AIProvider,
  AIProviderError,
  ConnectionStatus,
  GenerateOptions,
  GenerateResult,
  OllamaModelInfo,
} from './types';

const DEFAULT_OLLAMA_URL = () => process.env.OLLAMA_BASE_URL || 'http://localhost:11434';

function unreachable(baseUrl: string, err: unknown): AIProviderError {
  const msg = err instanceof Error ? err.message : String(err);
  return new AIProviderError(
    'CONNECTION',
    `Cannot reach Ollama at ${baseUrl}. ${msg}. Start Ollama with 'ollama serve' and pull a model (e.g. 'ollama pull qwen2.5:7b').`,
    err,
  );
}

export class OllamaProvider implements AIProvider {
  readonly id = 'ollama';
  private defaultModel: string;
  private baseUrl: string;

  constructor(opts?: { baseUrl?: string; defaultModel?: string }) {
    this.baseUrl = opts?.baseUrl ?? DEFAULT_OLLAMA_URL();
    this.defaultModel = opts?.defaultModel ?? process.env.OLLAMA_DEFAULT_MODEL ?? 'qwen2.5:7b';
  }

  async checkConnection(): Promise<ConnectionStatus> {
    try {
      const vr = await fetch(`${this.baseUrl}/api/version`, { cache: 'no-store' });
      if (!vr.ok) {
        return { connected: false, baseUrl: this.baseUrl, error: `Version check HTTP ${vr.status}` };
      }
      const version = (await vr.json())?.version as string | undefined;
      const models = await this.listModels();
      return { connected: true, baseUrl: this.baseUrl, version, availableModels: models };
    } catch (err) {
      return {
        connected: false,
        baseUrl: this.baseUrl,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async listModels(): Promise<OllamaModelInfo[]> {
    try {
      const r = await fetch(`${this.baseUrl}/api/tags`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as {
        models?: Array<{
          name: string;
          size: number;
          modified_at: string;
          details?: { family?: string; parameter_size?: string };
        }>;
      };
      return (data.models ?? []).map((m) => ({
        name: m.name,
        size: m.size,
        modifiedAt: m.modified_at,
        family: m.details?.family,
        parameterSize: m.details?.parameter_size,
      }));
    } catch (err) {
      throw unreachable(this.baseUrl, err);
    }
  }

  async generate(prompt: string, options: GenerateOptions = {}): Promise<GenerateResult> {
    const model = options.model ?? this.defaultModel;
    const body: Record<string, unknown> = {
      model,
      prompt,
      system: options.system,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.2,
        num_predict: options.maxTokens ?? 2048,
      },
    };
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: options.signal,
        cache: 'no-store',
      });
    } catch (err) {
      throw unreachable(this.baseUrl, err);
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      if (res.status === 404) {
        throw new AIProviderError(
          'MODEL',
          `Model "${model}" not installed. Run 'ollama pull ${model}' or pick a different model in Settings.`,
          txt,
        );
      }
      throw new AIProviderError('UNKNOWN', `Ollama returned HTTP ${res.status}: ${txt}`);
    }
    const data = (await res.json()) as {
      response: string;
      total_duration?: number;
      prompt_eval_count?: number;
      eval_count?: number;
    };
    return {
      text: data.response ?? '',
      model,
      totalDurationMs: data.total_duration ? Math.round(data.total_duration / 1e6) : undefined,
      promptTokens: data.prompt_eval_count,
      completionTokens: data.eval_count,
    };
  }

  async generateStructured<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options: GenerateOptions = {},
  ): Promise<T> {
    const system =
      (options.system ? options.system + '\n\n' : '') +
      'You MUST respond with ONLY valid JSON that matches the required shape. ' +
      'Do not include markdown code fences, comments, or any text outside the JSON object.';
    const attempts = 2;
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      const { text } = await this.generate(prompt, { ...options, system });
      const json = extractJson(text);
      if (json === null) {
        lastErr = new AIProviderError('VALIDATION', 'Model did not return parseable JSON.', text);
        continue;
      }
      const parsed = schema.safeParse(json);
      if (parsed.success) return parsed.data;
      lastErr = new AIProviderError(
        'VALIDATION',
        `AI response failed schema validation: ${parsed.error.message}`,
        { raw: text, issues: parsed.error.issues },
      );
    }
    throw lastErr instanceof Error
      ? lastErr
      : new AIProviderError('VALIDATION', 'AI response did not match schema.');
  }
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fenced) candidates.push(fenced[1].trim());
  candidates.push(trimmed);
  const first = firstJsonSpan(trimmed);
  if (first) candidates.push(first);
  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      /* try next */
    }
  }
  return null;
}

function firstJsonSpan(s: string): string | null {
  const start = Math.min(
    ...['{', '['].map((ch) => {
      const i = s.indexOf(ch);
      return i === -1 ? Number.POSITIVE_INFINITY : i;
    }),
  );
  if (!Number.isFinite(start)) return null;
  const open = s[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

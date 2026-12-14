import { z } from 'zod';

export interface GenerateOptions {
  model?: string;
  system?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface GenerateResult {
  text: string;
  model: string;
  totalDurationMs?: number;
  promptTokens?: number;
  completionTokens?: number;
}

export interface OllamaModelInfo {
  name: string;
  size: number;
  modifiedAt: string;
  family?: string;
  parameterSize?: string;
}

export interface ConnectionStatus {
  connected: boolean;
  baseUrl: string;
  version?: string;
  error?: string;
  availableModels?: OllamaModelInfo[];
}

export interface AIProvider {
  readonly id: string;
  checkConnection(): Promise<ConnectionStatus>;
  listModels(): Promise<OllamaModelInfo[]>;
  generate(prompt: string, options?: GenerateOptions): Promise<GenerateResult>;
  generateStructured<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options?: GenerateOptions,
  ): Promise<T>;
}

export class AIProviderError extends Error {
  code: 'CONNECTION' | 'MODEL' | 'VALIDATION' | 'TIMEOUT' | 'UNKNOWN';
  details?: unknown;
  constructor(code: AIProviderError['code'], message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

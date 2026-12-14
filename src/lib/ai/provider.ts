import { prisma } from '@/lib/db';
import { OllamaProvider } from './ollama-provider';
import type { AIProvider } from './types';

const SETTINGS_MODEL_KEY = 'ollama.model';
const SETTINGS_BASE_URL_KEY = 'ollama.baseUrl';

async function readSetting(key: string): Promise<string | undefined> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value;
}

export async function getActiveModel(): Promise<string> {
  const saved = await readSetting(SETTINGS_MODEL_KEY);
  return saved ?? process.env.OLLAMA_DEFAULT_MODEL ?? 'qwen2.5:7b';
}

export async function getActiveBaseUrl(): Promise<string> {
  const saved = await readSetting(SETTINGS_BASE_URL_KEY);
  return saved ?? process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
}

export async function setActiveModel(name: string): Promise<void> {
  await prisma.setting.upsert({
    where: { key: SETTINGS_MODEL_KEY },
    update: { value: name },
    create: { key: SETTINGS_MODEL_KEY, value: name },
  });
}

export async function setActiveBaseUrl(url: string): Promise<void> {
  await prisma.setting.upsert({
    where: { key: SETTINGS_BASE_URL_KEY },
    update: { value: url },
    create: { key: SETTINGS_BASE_URL_KEY, value: url },
  });
}

export async function getProvider(): Promise<AIProvider> {
  const [baseUrl, defaultModel] = await Promise.all([getActiveBaseUrl(), getActiveModel()]);
  return new OllamaProvider({ baseUrl, defaultModel });
}

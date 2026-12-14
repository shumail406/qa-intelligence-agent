import { prisma } from '@/lib/db';
import { OllamaProvider } from './ollama-provider';
import type { AIProvider } from './types';

const SETTINGS_MODEL_KEY = 'ollama.model';
const SETTINGS_BASE_URL_KEY = 'ollama.baseUrl';

async function readSetting(
  key: string,
  workspaceId?: string | null,
): Promise<string | undefined> {
  if (workspaceId) {
    const scoped = await prisma.setting.findUnique({
      where: { workspaceId_key: { workspaceId, key } },
    });
    if (scoped) return scoped.value;
  }
  const global = await prisma.setting.findFirst({
    where: { workspaceId: null, key },
  });
  return global?.value;
}

async function writeSetting(
  key: string,
  value: string,
  workspaceId?: string | null,
): Promise<void> {
  if (workspaceId) {
    await prisma.setting.upsert({
      where: { workspaceId_key: { workspaceId, key } },
      update: { value },
      create: { workspaceId, key, value },
    });
    return;
  }
  const existing = await prisma.setting.findFirst({
    where: { workspaceId: null, key },
  });
  if (existing) {
    await prisma.setting.update({ where: { id: existing.id }, data: { value } });
  } else {
    await prisma.setting.create({ data: { workspaceId: null, key, value } });
  }
}

export async function getActiveModel(workspaceId?: string | null): Promise<string> {
  const saved = await readSetting(SETTINGS_MODEL_KEY, workspaceId);
  return saved ?? process.env.OLLAMA_DEFAULT_MODEL ?? 'qwen2.5:7b';
}

export async function getActiveBaseUrl(workspaceId?: string | null): Promise<string> {
  const saved = await readSetting(SETTINGS_BASE_URL_KEY, workspaceId);
  return saved ?? process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
}

export async function setActiveModel(
  name: string,
  workspaceId?: string | null,
): Promise<void> {
  await writeSetting(SETTINGS_MODEL_KEY, name, workspaceId);
}

export async function setActiveBaseUrl(
  url: string,
  workspaceId?: string | null,
): Promise<void> {
  await writeSetting(SETTINGS_BASE_URL_KEY, url, workspaceId);
}

export async function getProvider(workspaceId?: string | null): Promise<AIProvider> {
  const [baseUrl, defaultModel] = await Promise.all([
    getActiveBaseUrl(workspaceId),
    getActiveModel(workspaceId),
  ]);
  return new OllamaProvider({ baseUrl, defaultModel });
}

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    setting: {
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      update: mocks.update,
      create: mocks.create,
      upsert: mocks.upsert,
    },
  },
}));

import {
  getActiveModel,
  getActiveBaseUrl,
  setActiveModel,
} from '@/lib/ai/provider';

describe('provider settings fallback chain', () => {
  beforeEach(() => {
    mocks.findUnique.mockReset();
    mocks.findFirst.mockReset();
    mocks.update.mockReset();
    mocks.create.mockReset();
    mocks.upsert.mockReset();
    delete process.env.OLLAMA_DEFAULT_MODEL;
    delete process.env.OLLAMA_BASE_URL;
  });

  it('returns the workspace-scoped value when a scoped row exists', async () => {
    mocks.findUnique.mockResolvedValue({ value: 'qwen2.5:14b' });
    const model = await getActiveModel('ws_1');
    expect(model).toBe('qwen2.5:14b');
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { workspaceId_key: { workspaceId: 'ws_1', key: 'ollama.model' } },
    });
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it('falls back to the global row when the workspace row is missing', async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue({ value: 'qwen2.5:7b' });
    const model = await getActiveModel('ws_1');
    expect(model).toBe('qwen2.5:7b');
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { workspaceId: null, key: 'ollama.model' },
    });
  });

  it('falls back to the env var when no DB rows exist', async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue(null);
    process.env.OLLAMA_DEFAULT_MODEL = 'qwen2.5:1.5b';
    const model = await getActiveModel('ws_1');
    expect(model).toBe('qwen2.5:1.5b');
  });

  it('falls back to the hardcoded default when nothing else is set', async () => {
    mocks.findFirst.mockResolvedValue(null);
    const model = await getActiveModel();
    expect(model).toBe('qwen2.5:7b');
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it('skips the scoped lookup when no workspace is passed', async () => {
    mocks.findFirst.mockResolvedValue({ value: 'http://localhost:11434' });
    const url = await getActiveBaseUrl();
    expect(url).toBe('http://localhost:11434');
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { workspaceId: null, key: 'ollama.baseUrl' },
    });
  });

  it('writes an existing global row via findFirst + update', async () => {
    mocks.findFirst.mockResolvedValue({ id: 'set_global_1', value: 'old' });
    await setActiveModel('qwen2.5:7b');
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 'set_global_1' },
      data: { value: 'qwen2.5:7b' },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('creates a new global row when none exists', async () => {
    mocks.findFirst.mockResolvedValue(null);
    await setActiveModel('qwen2.5:7b');
    expect(mocks.create).toHaveBeenCalledWith({
      data: { workspaceId: null, key: 'ollama.model', value: 'qwen2.5:7b' },
    });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('writes a workspace-scoped row via upsert', async () => {
    await setActiveModel('qwen2.5:7b', 'ws_1');
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { workspaceId_key: { workspaceId: 'ws_1', key: 'ollama.model' } },
      update: { value: 'qwen2.5:7b' },
      create: { workspaceId: 'ws_1', key: 'ollama.model', value: 'qwen2.5:7b' },
    });
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });
});

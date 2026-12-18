import fs from 'node:fs';
import { WORKSPACE_PATH } from './paths';

function slugFromStateFile(): string | null {
  try {
    const raw = JSON.parse(fs.readFileSync(WORKSPACE_PATH, 'utf8')) as {
      slug?: unknown;
    };
    return typeof raw.slug === 'string' && raw.slug ? raw.slug : null;
  } catch {
    return null;
  }
}

export function getWorkspaceSlug(): string {
  return process.env.E2E_WORKSPACE_SLUG ?? slugFromStateFile() ?? 'legacy-workspace';
}

export function workspaceUrl(path = ''): string {
  const base = `/w/${encodeURIComponent(getWorkspaceSlug())}`;
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

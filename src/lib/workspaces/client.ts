'use client';
import { workspaceSlugFromPath } from './active';

export function workspaceSlugFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  return workspaceSlugFromPath(window.location.pathname);
}

/**
 * Fetch wrapper that tells the API which workspace this tab is viewing.
 * The middleware cookie is the fallback; the header keeps concurrent tabs
 * on different workspaces isolated from each other.
 */
export async function workspaceFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const slug = workspaceSlugFromLocation();
  const headers = new Headers(init.headers);
  if (slug) headers.set('x-workspace-slug', slug);
  return fetch(input, { ...init, headers });
}

export const ACTIVE_WORKSPACE_COOKIE = 'qa_workspace_slug';
export const ACTIVE_WORKSPACE_HEADER = 'x-workspace-slug';

/** Extract the `[workspaceSlug]` segment from a `/w/:slug/...` pathname. */
export function workspaceSlugFromPath(pathname: string): string | null {
  const match = /^\/w\/([^/]+)/.exec(pathname);
  if (!match) return null;
  try {
    const decoded = decodeURIComponent(match[1]).trim();
    return decoded || null;
  } catch {
    return null;
  }
}

/** Build an app URL inside a workspace, e.g. workspacePath('acme', '/projects'). */
export function workspacePath(slug: string, path = ''): string {
  const base = `/w/${encodeURIComponent(slug)}`;
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

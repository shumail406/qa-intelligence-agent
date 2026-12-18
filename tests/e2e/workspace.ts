export const E2E_WORKSPACE_SLUG =
  process.env.E2E_WORKSPACE_SLUG ?? 'legacy-workspace';

export function workspaceUrl(path = ''): string {
  const base = `/w/${encodeURIComponent(E2E_WORKSPACE_SLUG)}`;
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

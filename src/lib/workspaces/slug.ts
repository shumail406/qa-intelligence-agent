export const WORKSPACE_SLUG_MAX = 48;

/**
 * Turn a human-readable workspace name into a URL-safe slug.
 * Returns "workspace" when the input has no usable characters.
 */
export function slugifyWorkspaceName(input: string): string {
  const ascii = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const slug = ascii
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, WORKSPACE_SLUG_MAX)
    .replace(/-+$/g, '');
  return slug || 'workspace';
}

/**
 * Generate a slug and append -2, -3, ... until `exists` reports it is free.
 */
export async function uniqueWorkspaceSlug(
  name: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugifyWorkspaceName(name);
  let candidate = base;
  let suffix = 2;
  while (await exists(candidate)) {
    const tail = `-${suffix}`;
    candidate = `${base.slice(0, WORKSPACE_SLUG_MAX - tail.length)}${tail}`;
    suffix += 1;
  }
  return candidate;
}

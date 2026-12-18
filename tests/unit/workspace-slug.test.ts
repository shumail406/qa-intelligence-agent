import { describe, it, expect } from 'vitest';
import {
  slugifyWorkspaceName,
  uniqueWorkspaceSlug,
  WORKSPACE_SLUG_MAX,
} from '@/lib/workspaces/slug';
import {
  workspacePath,
  workspaceSlugFromPath,
} from '@/lib/workspaces/active';

describe('slugifyWorkspaceName', () => {
  it('lowercases and hyphenates names', () => {
    expect(slugifyWorkspaceName('Acme QA Team')).toBe('acme-qa-team');
  });

  it('strips apostrophes instead of splitting the word', () => {
    expect(slugifyWorkspaceName("Shumail Farid's workspace")).toBe(
      'shumail-farids-workspace',
    );
  });

  it('normalizes accents and trims punctuation', () => {
    expect(slugifyWorkspaceName('  Café  Crème!  ')).toBe('cafe-creme');
  });

  it('falls back to "workspace" when nothing usable remains', () => {
    expect(slugifyWorkspaceName('!!!')).toBe('workspace');
  });

  it('caps length and avoids a trailing hyphen', () => {
    const slug = slugifyWorkspaceName('a'.repeat(120));
    expect(slug.length).toBeLessThanOrEqual(WORKSPACE_SLUG_MAX);
  });
});

describe('uniqueWorkspaceSlug', () => {
  it('returns the base slug when free', async () => {
    await expect(uniqueWorkspaceSlug('Acme', async () => false)).resolves.toBe(
      'acme',
    );
  });

  it('appends -2, -3 until a free slug is found', async () => {
    const taken = new Set(['acme', 'acme-2']);
    const slug = await uniqueWorkspaceSlug('Acme', async (c) => taken.has(c));
    expect(slug).toBe('acme-3');
  });
});

describe('workspace URL helpers', () => {
  it('extracts and decodes the slug from workspace paths', () => {
    expect(workspaceSlugFromPath('/w/acme/projects/123')).toBe('acme');
    expect(workspaceSlugFromPath('/w/my%20team')).toBe('my team');
    expect(workspaceSlugFromPath('/projects')).toBeNull();
    expect(workspaceSlugFromPath('/platform')).toBeNull();
  });

  it('builds workspace-prefixed paths', () => {
    expect(workspacePath('acme')).toBe('/w/acme');
    expect(workspacePath('acme', '/projects/1')).toBe('/w/acme/projects/1');
    expect(workspacePath('acme', 'documents')).toBe('/w/acme/documents');
    expect(workspacePath('my team', '/')).toBe('/w/my%20team/');
  });
});

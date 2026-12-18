import { redirect } from 'next/navigation';
import { requireWorkspace } from './workspace';
import { AuthenticationError } from './session';

/**
 * Resolve the active workspace for server-rendered pages. Unauthenticated
 * visitors are redirected to sign-in; workspace ambiguity/missing membership
 * remains a hard error until Phase 4 introduces workspace-scoped URLs.
 */
export async function requirePageWorkspace() {
  try {
    return await requireWorkspace();
  } catch (err) {
    if (err instanceof AuthenticationError) redirect('/sign-in');
    throw err;
  }
}

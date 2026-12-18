import { notFound, redirect } from 'next/navigation';
import { WorkspaceAuthorizationError } from '@/lib/db';
import { AuthenticationError, type Session } from './session';
import {
  requirePlatformAdmin,
  requireWorkspaceBySlug,
  type WorkspaceBySlug,
} from './workspace';

/**
 * Resolve the workspace for a server-rendered page. Unauthenticated visitors
 * are redirected to sign-in; unknown or foreign workspace slugs render 404.
 */
export async function requirePageWorkspace(
  workspaceSlug: string,
): Promise<WorkspaceBySlug> {
  try {
    return await requireWorkspaceBySlug(workspaceSlug);
  } catch (err) {
    if (err instanceof AuthenticationError) redirect('/sign-in');
    if (
      err instanceof WorkspaceAuthorizationError &&
      (err.status === 403 || err.status === 404)
    ) {
      notFound();
    }
    throw err;
  }
}

/**
 * Resolve a Platform Admin for a server-rendered page. Signed-out visitors
 * go to sign-in; signed-in non-admins see a 404.
 */
export async function requirePagePlatformAdmin(): Promise<Session> {
  try {
    return await requirePlatformAdmin();
  } catch (err) {
    if (err instanceof AuthenticationError) redirect('/sign-in');
    if (
      err instanceof WorkspaceAuthorizationError &&
      (err.status === 403 || err.status === 404)
    ) {
      notFound();
    }
    throw err;
  }
}

import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  ACTIVE_WORKSPACE_COOKIE,
  workspaceSlugFromPath,
} from './lib/workspaces/active';

const PUBLIC_PATH_PREFIXES = [
  '/sign-in',
  '/accept-invite',
  '/api/auth',
  '/_next',
];

const PUBLIC_EXACT = new Set(['/favicon.ico', '/robots.txt']);

const LEGACY_APP_PATH = /^\/(projects|documents|requirements|test-cases|risks|reports|settings)(\/|$)/;

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function safeNextPath(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Development/CI without secrets keeps the old local bypass. Production
  // fails closed instead of silently exposing the app without auth checks.
  if (!url || !anonKey) {
    if (process.env.NODE_ENV === 'production') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'authentication unavailable' },
          { status: 503 },
        );
      }
      return new NextResponse('Authentication is not configured.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const publicPath = isPublicPath(pathname);

  if (!user && !publicPath) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'authentication required' },
        { status: 401 },
      );
    }
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/sign-in';
    redirectUrl.search = '';
    redirectUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && pathname === '/sign-in') {
    const next = safeNextPath(request.nextUrl.searchParams.get('next'));
    const redirectUrl = request.nextUrl.clone();
    if (next) {
      const target = new URL(next, request.url);
      return NextResponse.redirect(target);
    }
    redirectUrl.pathname = '/';
    redirectUrl.search = '';
    redirectUrl.searchParams.delete('next');
    return NextResponse.redirect(redirectUrl);
  }

  if (user) {
    // Keep the active workspace in sync with the URL so API routes and
    // legacy bookmarks know which workspace the UI is showing.
    const workspaceSlug = workspaceSlugFromPath(pathname);
    if (workspaceSlug) {
      supabaseResponse.cookies.set(ACTIVE_WORKSPACE_COOKIE, workspaceSlug, {
        path: '/',
        sameSite: 'lax',
        httpOnly: false,
        maxAge: 60 * 60 * 24 * 30,
        secure: process.env.NODE_ENV === 'production',
      });
    }

    if (LEGACY_APP_PATH.test(pathname)) {
      const activeSlug =
        workspaceSlug ?? request.cookies.get(ACTIVE_WORKSPACE_COOKIE)?.value;
      if (activeSlug) {
        return NextResponse.redirect(
          new URL(
            `/w/${encodeURIComponent(activeSlug)}${pathname}${request.nextUrl.search}`,
            request.url,
          ),
          { status: 302 },
        );
      }
      const target = request.nextUrl.clone();
      target.pathname = '/';
      target.search = '';
      target.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(target, { status: 302 });
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};

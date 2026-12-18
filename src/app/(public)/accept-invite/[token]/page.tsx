'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, LogIn, Mail, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/auth/supabase-browser';

type AuthState = 'loading' | 'signed-out' | 'signed-in';

const ERROR_MESSAGES: Record<string, string> = {
  'invitation not found': 'This invitation link is not valid.',
  'already accepted': 'This invitation has already been accepted.',
  'invitation revoked': 'This invitation has been revoked.',
  'invitation expired': 'This invitation has expired. Ask a workspace admin for a new one.',
  'email mismatch':
    'This invitation was sent to a different email address. Sign in with the invited account.',
};

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = decodeURIComponent(String(params?.token ?? ''));

  const [auth, setAuth] = useState<AuthState>('loading');
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser();
        if (!cancelled) setAuth(data.user ? 'signed-in' : 'signed-out');
      } catch {
        if (!cancelled) setAuth('signed-out');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function accept() {
    setError(null);
    setAccepting(true);
    try {
      const res = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        setAuth('signed-out');
        setError('Sign in to accept this invitation.');
        return;
      }
      if (!res.ok) {
        setError(
          (data?.error && ERROR_MESSAGES[data.error as string]) ??
            data?.error ??
            `Could not accept invitation (${res.status})`,
        );
        return;
      }
      if (data?.workspaceSlug) {
        router.replace(`/w/${encodeURIComponent(data.workspaceSlug)}`);
        router.refresh();
      } else {
        router.replace('/');
        router.refresh();
      }
    } catch {
      setError('Could not accept invitation. Please try again.');
    } finally {
      setAccepting(false);
    }
  }

  const signInHref = `/sign-in?next=${encodeURIComponent(
    `/accept-invite/${token}`,
  )}`;

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Mail className="h-4 w-4" />
            QA Intelligence
          </div>
          <CardTitle>You&apos;ve been invited</CardTitle>
          <CardDescription>
            Accept this invitation to join the workspace and start collaborating.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {auth === 'loading' ? (
            <p className="text-sm text-muted-foreground">Checking your session…</p>
          ) : auth === 'signed-out' ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Sign in with the email address that received the invitation.
              </p>
              <Link href={signInHref} className="block">
                <Button className="w-full gap-2">
                  <LogIn className="h-4 w-4" />
                  Sign in to accept
                </Button>
              </Link>
            </div>
          ) : (
            <Button
              className="w-full gap-2"
              onClick={accept}
              disabled={accepting || !token}
            >
              <CheckCircle2 className="h-4 w-4" />
              {accepting ? 'Accepting…' : 'Accept invitation'}
            </Button>
          )}

          {error ? (
            <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

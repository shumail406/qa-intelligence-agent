'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { createSupabaseBrowserClient } from '@/lib/auth/supabase-browser';

type Mode = 'sign-in' | 'sign-up';

export default function SignInPage() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get('next') ?? '/';

  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    try {
      if (mode === 'sign-up') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpErr) throw signUpErr;
        // Email-confirmation projects return no session; tell the user.
        if (!data.session) {
          setInfo(
            'Check your inbox to confirm the address, then come back and sign in.',
          );
          return;
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
      }

      const syncRes = await fetch('/api/auth/sync', { method: 'POST' });
      if (!syncRes.ok) {
        const body = await syncRes.json().catch(() => null);
        throw new Error(body?.error ?? `sync failed (${syncRes.status})`);
      }

      router.replace(next);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'authentication failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4" />
            QA Intelligence
          </div>
          <CardTitle>
            {mode === 'sign-up' ? 'Create your account' : 'Sign in'}
          </CardTitle>
          <CardDescription>
            {mode === 'sign-up'
              ? 'Spin up a workspace for your team.'
              : 'Access your QA Intelligence workspace.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={
                  mode === 'sign-up' ? 'new-password' : 'current-password'
                }
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              {mode === 'sign-up' ? (
                <p className="text-xs text-muted-foreground">
                  At least 8 characters.
                </p>
              ) : null}
            </div>

            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {info ? (
              <p className="text-sm text-muted-foreground">{info}</p>
            ) : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading
                ? 'Working…'
                : mode === 'sign-up'
                  ? 'Create account'
                  : 'Sign in'}
            </Button>

            <button
              type="button"
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
              onClick={() => {
                setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up');
                setError(null);
                setInfo(null);
              }}
              disabled={loading}
            >
              {mode === 'sign-up'
                ? 'Have an account? Sign in'
                : "Don't have an account? Sign up"}
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

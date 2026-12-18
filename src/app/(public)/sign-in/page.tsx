'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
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

const MIN_PASSWORD_LENGTH = 8;
const SPECIAL_CHAR_RE = /[^A-Za-z0-9]/;

function validateSignUp(input: {
  name: string;
  password: string;
  confirmPassword: string;
}): string | null {
  if (!input.name.trim()) {
    return 'Please enter your name.';
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (!SPECIAL_CHAR_RE.test(input.password)) {
    return 'Password must contain at least one special character.';
  }
  if (input.password !== input.confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

function PasswordField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  disabled?: boolean;
  helper?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <div className="relative">
        <Input
          id={props.id}
          type={visible ? 'text' : 'password'}
          autoComplete={props.autoComplete}
          required
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          disabled={props.disabled}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
          tabIndex={-1}
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
      {props.helper ? (
        <p className="text-xs text-muted-foreground">{props.helper}</p>
      ) : null}
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6 text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <SignInForm />
    </Suspense>
  );
}

function safeNextPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return '/';
  }
  return value;
}

function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get('next'));

  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'sign-up') {
      const invalid = validateSignUp({ name, password, confirmPassword });
      if (invalid) {
        setError(invalid);
        return;
      }
    }

    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    try {
      if (mode === 'sign-up') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: name.trim() } },
        });
        if (signUpErr) throw signUpErr;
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
      const syncData = await syncRes.json().catch(() => null);
      const workspaceSlug: string | null =
        typeof syncData?.workspaceSlug === 'string'
          ? syncData.workspaceSlug
          : null;

      let destination = next;
      const legacyAppPath =
        /^\/(projects|documents|requirements|test-cases|risks|reports|settings)(\/|$)/.test(
          next,
        );
      if (workspaceSlug && (!next || next === '/')) {
        destination = `/w/${encodeURIComponent(workspaceSlug)}`;
      } else if (workspaceSlug && legacyAppPath) {
        destination = `/w/${encodeURIComponent(workspaceSlug)}${next}`;
      }

      router.replace(destination);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'authentication failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up');
    setError(null);
    setInfo(null);
    setPassword('');
    setConfirmPassword('');
  }

  const isSignUp = mode === 'sign-up';

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4" />
            QA Intelligence
          </div>
          <CardTitle>
            {isSignUp ? 'Create your account' : 'Sign in'}
          </CardTitle>
          <CardDescription>
            {isSignUp
              ? 'Spin up a workspace for your team.'
              : 'Access your QA Intelligence workspace.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {isSignUp ? (
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                />
              </div>
            ) : null}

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

            <PasswordField
              id="password"
              label="Password"
              value={password}
              onChange={setPassword}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              disabled={loading}
              helper={
                isSignUp
                  ? 'At least 8 characters, including one special character.'
                  : undefined
              }
            />

            {isSignUp ? (
              <PasswordField
                id="confirm-password"
                label="Confirm password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                disabled={loading}
              />
            ) : null}

            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {info ? (
              <p className="text-sm text-muted-foreground">{info}</p>
            ) : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading
                ? 'Working…'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </Button>

            <button
              type="button"
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
              onClick={switchMode}
              disabled={loading}
            >
              {isSignUp
                ? 'Have an account? Sign in'
                : "Don't have an account? Sign up"}
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Mail, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { workspaceFetch } from '@/lib/workspaces/client';

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  createdAt: string;
};

export function InvitationsPanel() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await workspaceFetch('/api/invitations', { cache: 'no-store' });
      if (r.status === 403 || r.status === 404) {
        setForbidden(true);
        return;
      }
      const data = await r.json().catch(() => null);
      if (r.ok) {
        setInvitations(data?.invitations ?? []);
        setForbidden(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    if (!email.trim()) return;
    setCreating(true);
    setError(null);
    setCreatedLink(null);
    setCopied(false);
    try {
      const r = await workspaceFetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        setError(data?.error ?? `Could not create invitation (${r.status})`);
        return;
      }
      const token = data?.invitation?.token;
      if (token) {
        setCreatedLink(`${window.location.origin}/accept-invite/${token}`);
      }
      setEmail('');
      await load();
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async () => {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable; the link remains visible to copy manually.
    }
  };

  if (loading && invitations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Team &amp; invitations</CardTitle>
          <CardDescription>Loading…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (forbidden) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Team &amp; invitations</CardTitle>
          <CardDescription>
            Only workspace owners and admins can invite members.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">Team &amp; invitations</CardTitle>
        </div>
        <CardDescription>
          Invite teammates to this workspace. Invitations expire after 7 days.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_150px_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="teammate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={creating}
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v === 'ADMIN' ? 'ADMIN' : 'MEMBER')}
              disabled={creating}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MEMBER">Member</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={create} disabled={creating || !email.trim()}>
            {creating ? 'Creating…' : 'Invite'}
          </Button>
        </div>

        {error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {createdLink ? (
          <div className="space-y-2 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Mail className="h-4 w-4" />
              Invitation link ready
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded bg-background px-2 py-1 text-xs">
                {createdLink}
              </code>
              <Button size="sm" variant="outline" onClick={copyLink} className="gap-1.5">
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Share this link with the invited teammate. They must sign in with the
              invited email address.
            </p>
          </div>
        ) : null}

        <div>
          <h3 className="mb-2 text-sm font-medium">Invitations</h3>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invitations yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv) => (
                    <tr key={inv.id} className="border-t">
                      <td className="px-3 py-2 font-medium">{inv.email}</td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">{inv.role}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary">{inv.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(inv.expiresAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

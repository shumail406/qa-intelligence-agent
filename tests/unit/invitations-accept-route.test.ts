import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  invitationFindUnique: vi.fn(),
  invitationUpdate: vi.fn(),
  userUpsert: vi.fn(),
  workspaceMemberUpsert: vi.fn(),
  workspaceFindUnique: vi.fn(),
  workspaceUpdate: vi.fn(),
  prismaTransaction: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: () => ({ getAll: () => [], set: () => {} }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(),
  createBrowserClient: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/lib/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth/session')>(
    '@/lib/auth/session',
  );
  return { ...actual, requireSession: mocks.requireSession };
});

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      auditLog: { create: vi.fn() },
      invitation: {
        findUnique: mocks.invitationFindUnique,
        update: mocks.invitationUpdate,
      },
      user: { upsert: mocks.userUpsert },
      workspace: {
        findUnique: mocks.workspaceFindUnique,
        update: mocks.workspaceUpdate,
      },
      workspaceMember: { upsert: mocks.workspaceMemberUpsert },
      $transaction: mocks.prismaTransaction,
    },
  };
});

import { POST } from '@/app/api/invitations/accept/route';

const SESSION = { userId: 'u_1', email: 'teammate@example.com' };
const FUTURE = new Date(Date.now() + 1000 * 60 * 60 * 24);

function req(body: unknown) {
  return new NextRequest('http://test.local/api/invitations/accept', {
    method: 'POST',
    body: body == null ? undefined : JSON.stringify(body),
  });
}

describe('/api/invitations/accept POST', () => {
  beforeEach(() => {
    mocks.requireSession.mockReset();
    mocks.invitationFindUnique.mockReset();
    mocks.invitationUpdate.mockReset();
    mocks.userUpsert.mockReset();
    mocks.workspaceMemberUpsert.mockReset();
    mocks.workspaceFindUnique.mockReset();
    mocks.workspaceUpdate.mockReset();
    mocks.prismaTransaction.mockReset();
    mocks.requireSession.mockResolvedValue(SESSION);
    mocks.userUpsert.mockResolvedValue({ id: SESSION.userId });
    mocks.prismaTransaction.mockResolvedValue([
      { role: 'MEMBER' },
      { status: 'ACCEPTED' },
    ]);
  });

  it('accepts a valid PENDING invitation', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: SESSION.email,
      token: 'tkn',
      workspaceId: 'ws_1',
      role: 'MEMBER',
      status: 'PENDING',
      expiresAt: FUTURE,
      workspace: { name: 'Acme', slug: 'acme' },
    });
    const res = await POST(req({ token: 'tkn_valid_12345678' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ workspaceId: 'ws_1', workspaceSlug: 'acme' });
    expect(mocks.prismaTransaction).toHaveBeenCalledTimes(1);
  });

  it('assigns a slug when accepting into a slugless workspace', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: SESSION.email,
      token: 'tkn',
      workspaceId: 'ws_old',
      role: 'MEMBER',
      status: 'PENDING',
      expiresAt: FUTURE,
      workspace: { name: 'Old Team', slug: null },
    });
    mocks.workspaceFindUnique.mockResolvedValue(null);
    const res = await POST(req({ token: 'tkn_valid_12345678' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ workspaceId: 'ws_old', workspaceSlug: 'old-team' });
    expect(mocks.workspaceUpdate).toHaveBeenCalledWith({
      where: { id: 'ws_old' },
      data: { slug: 'old-team' },
    });
  });

  it('returns 400 when body is missing a token', async () => {
    const res = await POST(req(null));
    expect(res.status).toBe(400);
  });

  it('returns 404 when token is unknown', async () => {
    mocks.invitationFindUnique.mockResolvedValue(null);
    const res = await POST(req({ token: 'tkn_unknown_xxxxxx' }));
    expect(res.status).toBe(404);
    expect(mocks.prismaTransaction).not.toHaveBeenCalled();
  });

  it('returns 409 when the invitation is already ACCEPTED', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: SESSION.email,
      token: 'tkn',
      workspaceId: 'ws_1',
      role: 'MEMBER',
      status: 'ACCEPTED',
      expiresAt: FUTURE,
    });
    const res = await POST(req({ token: 'tkn_already_accept' }));
    expect(res.status).toBe(409);
  });

  it('returns 410 when REVOKED', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: SESSION.email,
      token: 'tkn',
      workspaceId: 'ws_1',
      role: 'MEMBER',
      status: 'REVOKED',
      expiresAt: FUTURE,
    });
    const res = await POST(req({ token: 'tkn_revoked_xxxxxx' }));
    expect(res.status).toBe(410);
  });

  it('returns 410 and marks EXPIRED when past expiresAt', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: SESSION.email,
      token: 'tkn',
      workspaceId: 'ws_1',
      role: 'MEMBER',
      status: 'PENDING',
      expiresAt: new Date(Date.now() - 1000),
    });
    const res = await POST(req({ token: 'tkn_expired_xxxxxx' }));
    expect(res.status).toBe(410);
    expect(mocks.invitationUpdate).toHaveBeenCalledWith({
      where: { id: 'inv_1' },
      data: { status: 'EXPIRED' },
    });
  });

  it('returns 403 when invitation email does not match the session email', async () => {
    mocks.invitationFindUnique.mockResolvedValue({
      id: 'inv_1',
      email: 'someone-else@example.com',
      token: 'tkn',
      workspaceId: 'ws_1',
      role: 'MEMBER',
      status: 'PENDING',
      expiresAt: FUTURE,
    });
    const res = await POST(req({ token: 'tkn_mismatch_xxxxx' }));
    expect(res.status).toBe(403);
    expect(mocks.prismaTransaction).not.toHaveBeenCalled();
  });
});

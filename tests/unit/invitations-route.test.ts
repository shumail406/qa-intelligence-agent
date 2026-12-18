import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  invitationCreate: vi.fn(),
  invitationFindMany: vi.fn(),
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

vi.mock('@/lib/auth/workspace', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth/workspace')>(
    '@/lib/auth/workspace',
  );
  return { ...actual, requireWorkspace: mocks.requireWorkspace };
});

vi.mock('@/lib/db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db')>('@/lib/db');
  return {
    ...actual,
    prisma: {
      auditLog: { create: vi.fn() },
      invitation: {
        create: mocks.invitationCreate,
        findMany: mocks.invitationFindMany,
      },
    },
  };
});

import { POST, GET } from '@/app/api/invitations/route';

const OWNER_CTX = {
  workspaceId: 'ws_1',
  userId: 'u_1',
  role: 'OWNER' as const,
  platformRole: 'USER' as const,
};

const MEMBER_CTX = { ...OWNER_CTX, role: 'MEMBER' as const };

function post(body: unknown) {
  return new NextRequest('http://test.local/api/invitations', {
    method: 'POST',
    body: body == null ? undefined : JSON.stringify(body),
  });
}

function get(qs = '') {
  return new NextRequest(`http://test.local/api/invitations${qs}`);
}

describe('/api/invitations POST', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.invitationCreate.mockReset();
    mocks.invitationFindMany.mockReset();
  });

  it('creates an invitation for an OWNER', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.invitationCreate.mockResolvedValue({
      id: 'inv_1',
      email: 'teammate@example.com',
      role: 'MEMBER',
      token: 'tkn_xyz',
      workspaceId: 'ws_1',
      status: 'PENDING',
      expiresAt: new Date('2027-01-01'),
      createdAt: new Date('2026-12-25'),
    });
    const res = await POST(post({ email: 'teammate@example.com' }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.invitation.email).toBe('teammate@example.com');
    expect(body.invitation.role).toBe('MEMBER');
    expect(mocks.invitationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'teammate@example.com',
          role: 'MEMBER',
          workspaceId: 'ws_1',
          invitedById: 'u_1',
        }),
      }),
    );
  });

  it('lower-cases the email on insert', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.invitationCreate.mockResolvedValue({
      id: 'inv_2',
      email: 'teammate@example.com',
      role: 'MEMBER',
      token: 'tkn',
      workspaceId: 'ws_1',
      status: 'PENDING',
      expiresAt: new Date(),
      createdAt: new Date(),
    });
    await POST(post({ email: 'Teammate@EXAMPLE.com' }));
    const callArg = mocks.invitationCreate.mock.calls[0][0];
    expect(callArg.data.email).toBe('teammate@example.com');
  });

  it('rejects MEMBER callers with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await POST(post({ email: 'teammate@example.com' }));
    expect(res.status).toBe(403);
    expect(mocks.invitationCreate).not.toHaveBeenCalled();
  });

  it('allows a PLATFORM_ADMIN who is only a MEMBER in the workspace', async () => {
    mocks.requireWorkspace.mockResolvedValue({
      ...MEMBER_CTX,
      platformRole: 'PLATFORM_ADMIN',
    });
    mocks.invitationCreate.mockResolvedValue({
      id: 'inv_3',
      email: 'x@y.com',
      role: 'MEMBER',
      token: 'tkn',
      workspaceId: 'ws_1',
      status: 'PENDING',
      expiresAt: new Date(),
      createdAt: new Date(),
    });
    const res = await POST(post({ email: 'x@y.com' }));
    expect(res.status).toBe(201);
  });

  it('returns 400 for invalid email', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    const res = await POST(post({ email: 'not-an-email' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for missing body', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    const res = await POST(post(null));
    expect(res.status).toBe(400);
  });
});

describe('/api/invitations GET', () => {
  beforeEach(() => {
    mocks.requireWorkspace.mockReset();
    mocks.invitationFindMany.mockReset();
  });

  it('lists invitations for an OWNER', async () => {
    mocks.requireWorkspace.mockResolvedValue(OWNER_CTX);
    mocks.invitationFindMany.mockResolvedValue([
      {
        id: 'inv_1',
        email: 'x@y.com',
        role: 'MEMBER',
        status: 'PENDING',
        expiresAt: new Date(),
        createdAt: new Date(),
      },
    ]);
    const res = await GET(get('?status=PENDING'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.invitations).toHaveLength(1);
    expect(mocks.invitationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: 'ws_1', status: 'PENDING' },
      }),
    );
  });

  it('rejects MEMBER callers with 403', async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER_CTX);
    const res = await GET(get());
    expect(res.status).toBe(403);
  });
});

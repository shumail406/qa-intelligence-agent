import { describe, it, expect } from 'vitest';
import {
  generateInvitationToken,
  invitationExpiry,
  isExpired,
  INVITATION_TOKEN_LENGTH,
  INVITATION_TTL_DAYS,
  MS_PER_DAY,
} from '@/lib/auth/invitations';

describe('invitations helpers', () => {
  it('generates a URL-safe token of the configured length', () => {
    const t = generateInvitationToken();
    expect(t).toHaveLength(INVITATION_TOKEN_LENGTH);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('generates a unique token per call', () => {
    const tokens = new Set(
      Array.from({ length: 100 }, () => generateInvitationToken()),
    );
    expect(tokens.size).toBe(100);
  });

  it('invitationExpiry is INVITATION_TTL_DAYS from the given time', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const exp = invitationExpiry(now);
    expect(exp.getTime() - now.getTime()).toBe(INVITATION_TTL_DAYS * MS_PER_DAY);
  });

  it('isExpired returns true for a past date', () => {
    expect(isExpired(new Date(Date.now() - 1000))).toBe(true);
  });

  it('isExpired returns false for a future date', () => {
    expect(isExpired(new Date(Date.now() + 1000))).toBe(false);
  });

  it('isExpired is inclusive at the boundary', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    expect(isExpired(now, now)).toBe(true);
  });
});

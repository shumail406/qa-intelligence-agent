import { nanoid } from 'nanoid';

export type InvitationRole = 'ADMIN' | 'MEMBER';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export const INVITATION_TOKEN_LENGTH = 32;
export const INVITATION_TTL_DAYS = 7;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function generateInvitationToken(): string {
  return nanoid(INVITATION_TOKEN_LENGTH);
}

export function invitationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * MS_PER_DAY);
}

export function isExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

import { createHash, randomBytes } from 'node:crypto';
import type { Account } from '@/app/accounts/account.js';

const durationMs = 7 * 24 * 60 * 60 * 1000;

export type Session = Readonly<{ tokenHash: string; accountId: string; expiresAt: Date }>;

/** Who is logged in. */
export type SessionUser = Pick<Account, 'id' | 'role' | 'name'>;

/** The token goes only to the browser; what is saved is its hash. */
export function openSession(accountId: string, now: Date): Readonly<{ token: string; session: Session }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + durationMs);
  return { token, session: { tokenHash: hashToken(token), accountId, expiresAt } };
}

/** Without salt, because the token is already random. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

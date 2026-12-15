import type { Role } from '@/app/accounts/account.js';

/**
 * The e-mail is already normalized by the rule of account.ts. `previousToken` is the session this
 * browser had, replaced by the new one; empty without one.
 */
export type LogInInput = Readonly<{
  email: string;
  password: string;
  previousToken: string;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;

export type LogInOutput = Readonly<{ token: string; expiresAt: Date; role: Role }>;

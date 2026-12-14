import type { Role } from '@/app/accounts/account.js';

/**
 * The e-mail is already normalized by the rule of account.ts. `previousToken` is the session this
 * browser had, replaced by the new one; empty without one.
 */
export type LogInInput = Readonly<{ email: string; password: string; previousToken: string }>;

export type LogInOutput = Readonly<{ token: string; expiresAt: Date; role: Role }>;

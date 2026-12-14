import type { Role } from '@/app/accounts/account.js';

/** The e-mail is already normalized by the rule of account.ts. */
export type LogInInput = Readonly<{ email: string; password: string }>;

export type LogInOutput = Readonly<{ token: string; expiresAt: Date; role: Role }>;

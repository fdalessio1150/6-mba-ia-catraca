import type { SessionUser } from '@/app/accounts/session.js';

export type AuthenticateSessionInput = Readonly<{ token: string }>;

/** Without user, the session is unknown, ended or expired. */
export type AuthenticateSessionOutput = Readonly<{ user: SessionUser | undefined }>;

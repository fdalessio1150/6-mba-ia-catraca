/**
 * The fields are already validated by the rules of account.ts. `previousToken` is the session this
 * browser had, replaced by the new one; empty without one.
 */
export type SignUpInput = Readonly<{ name: string; email: string; password: string; previousToken: string }>;

export type SignUpOutput = Readonly<{ token: string; expiresAt: Date }>;

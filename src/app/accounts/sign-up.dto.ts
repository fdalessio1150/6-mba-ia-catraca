/**
 * The fields are already validated by the rules of account.ts. `previousToken` is the session this
 * browser had, replaced by the new one; empty without one.
 */
export type SignUpInput = Readonly<{
  name: string;
  email: string;
  password: string;
  previousToken: string;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;

export type SignUpOutput = Readonly<{ token: string; expiresAt: Date }>;

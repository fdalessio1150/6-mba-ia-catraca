/** Already validated by the rules of account.ts. */
export type SignUpInput = Readonly<{ name: string; email: string; password: string }>;

export type SignUpOutput = Readonly<{ token: string; expiresAt: Date }>;

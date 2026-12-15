import { z } from 'zod';

const positiveInteger = z.coerce.number().int().positive();

const envSchema = z.object({
  PORT: positiveInteger,
  HTTP_HANDLER_TIMEOUT_MS: positiveInteger,
  PARTNER_API_KEY: z.string().min(1),
  PAYMENT_DELAY_FACTOR: z.coerce.number().positive(),
  PAYMENT_WORKER_INTERVAL_MS: positiveInteger,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DB_CONNECTION_TIMEOUT_MS: positiveInteger,
  DB_LOCK_TIMEOUT_MS: positiveInteger,
  DB_STATEMENT_TIMEOUT_MS: positiveInteger,
  DB_IDLE_IN_TRANSACTION_TIMEOUT_MS: positiveInteger,
});

export type Env = Readonly<z.infer<typeof envSchema>>;

/** The only reader of `process.env`. The defaults live in compose.yaml. */
export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    // Only the names: a value may carry a password.
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])));
    throw new Error(`Missing or invalid environment variables: ${[...names].join(', ')}`);
  }
  return result.data;
}

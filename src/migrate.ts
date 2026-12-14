import { fileURLToPath } from 'node:url';
import { type DescribedError, describeError } from '@/describe-error.js';
import { readEnv } from '@/env.js';
import { loadInitialData } from '@/out/postgres/initial-data.js';
import { Migrator } from '@/out/postgres/migrator.js';
import { createPool } from '@/out/postgres/pool.js';
import { Db } from '@/out/postgres/transaction-context.js';

async function migrate(): Promise<void> {
  const env = readEnv();

  const migrator = new Migrator({
    databaseUrl: env.DATABASE_URL,
    directory: fileURLToPath(new URL('../db/migrations', import.meta.url)),
  });
  const applied = await migrator.run();
  for (const name of applied) {
    console.log(`  ${name}`);
  }
  console.log(`migrações aplicadas: ${applied.length}`);

  const pool = createPool(
    {
      url: env.DATABASE_URL,
      connectionTimeoutMs: env.DB_CONNECTION_TIMEOUT_MS,
      lockTimeoutMs: env.DB_LOCK_TIMEOUT_MS,
      statementTimeoutMs: env.DB_STATEMENT_TIMEOUT_MS,
      idleInTransactionTimeoutMs: env.DB_IDLE_IN_TRANSACTION_TIMEOUT_MS,
    },
    printError,
  );
  try {
    await loadInitialData(new Db(pool));
    console.log('dados iniciais carregados');
  } finally {
    await pool.end();
  }
}

function printError(error: unknown): void {
  let described: DescribedError | undefined = describeError(error);
  while (described !== undefined) {
    const { type, message, code, stack, cause }: DescribedError = described;
    console.error(stack || `${type}: ${message}`);
    if (code !== undefined) {
      console.error(`  code: ${code}`);
    }
    if (cause !== undefined) {
      console.error('Caused by:');
    }
    described = cause;
  }
}

try {
  await migrate();
} catch (error) {
  // Every error: left to Node, it would be printed whole, with the values of the row.
  printError(error);
  process.exitCode = 1;
}

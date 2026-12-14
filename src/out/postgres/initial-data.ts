import { loadInitialAccounts } from '@/out/postgres/accounts/initial-accounts.js';
import type { Db } from '@/out/postgres/transaction-context.js';

type InitialDataStep = (db: Db) => Promise<void>;

/** Runs on every start, so each step must be idempotent. */
const steps: readonly InitialDataStep[] = [loadInitialAccounts];

export async function loadInitialData(db: Db): Promise<void> {
  for (const step of steps) {
    await step(db);
  }
}

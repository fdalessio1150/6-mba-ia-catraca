import type { UnitOfWork, UnitOfWorkOptions } from '@/app/shared/unit-of-work.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class PgUnitOfWork implements UnitOfWork {
  constructor(private readonly db: Db) {}

  run<T>(work: () => Promise<T>, { signal }: UnitOfWorkOptions = {}): Promise<T> {
    return this.db.transaction(work, signal);
  }
}

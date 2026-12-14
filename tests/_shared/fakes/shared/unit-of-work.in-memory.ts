import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/** Undoes nothing: the rollback is proved in tests/db/. */
export class InMemoryUnitOfWork implements UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}

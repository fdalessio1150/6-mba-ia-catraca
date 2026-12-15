import type { UnitOfWork, UnitOfWorkOptions } from '@/app/shared/unit-of-work.js';

/** Undoes nothing: the rollback is proved in tests/db/. It only records the signal of each `run`. */
export class InMemoryUnitOfWork implements UnitOfWork {
  /** The signal given to each `run`, in order; `undefined` where there was none. */
  readonly signals: (AbortSignal | undefined)[] = [];

  run<T>(work: () => Promise<T>, options: UnitOfWorkOptions = {}): Promise<T> {
    this.signals.push(options.signal);
    return work();
  }
}

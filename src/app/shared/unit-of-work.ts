export type UnitOfWorkOptions = Readonly<{
  /** The signal of the request: if it was aborted by the time `work` ends, the transaction is undone, not confirmed. */
  signal?: AbortSignal | undefined;
}>;

/** While `work` runs, every repository uses its transaction. If it fails, nothing is saved. */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>, options?: UnitOfWorkOptions): Promise<T>;
}

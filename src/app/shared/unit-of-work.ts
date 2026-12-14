/** While `work` runs, every repository uses its transaction. If it fails, nothing is saved. */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
}

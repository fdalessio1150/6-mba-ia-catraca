/** Only the ones in use: each entry translates every category to its own format. */
export type ErrorCategory = 'conflict' | 'contention' | 'not-found' | 'rule-violated';

/** What a use case refuses. Any other error is unexpected. */
export abstract class AppError extends Error {
  abstract readonly category: ErrorCategory;
}

/** The lock of an event was not free in time, or two transactions waited for each other: it passes, so try again. */
export class ContentionError extends AppError {
  readonly category = 'contention';

  /** `cause` is what the database said, for the log. */
  constructor(options?: ErrorOptions) {
    super('The event is busy with another operation', options);
  }
}

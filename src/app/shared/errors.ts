/** Only the ones in use: each entry translates every category to its own format. */
export type ErrorCategory = 'conflict' | 'not-found' | 'rule-violated';

/** What a use case refuses. Any other error is unexpected. */
export abstract class AppError extends Error {
  abstract readonly category: ErrorCategory;
}

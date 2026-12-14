export type DescribedError = Readonly<{
  type: string;
  message: string;
  code?: string | number;
  /** Empty when what was thrown is not an error. */
  stack: string;
  cause?: DescribedError;
}>;

/**
 * What may be logged of an error. The `detail` of PostgreSQL carries values of the row, such as an
 * e-mail, and the error of a lost connection carries the whole client, with the key of the session.
 */
export function describeError(error: unknown): DescribedError {
  if (!(error instanceof Error)) {
    return { type: typeof error, message: String(error), stack: '' };
  }
  const code = 'code' in error ? error.code : undefined;
  return {
    type: error.constructor.name,
    message: error.message,
    stack: error.stack ?? '',
    ...((typeof code === 'string' || typeof code === 'number') && { code }),
    ...(error.cause !== undefined && { cause: describeError(error.cause) }),
  };
}

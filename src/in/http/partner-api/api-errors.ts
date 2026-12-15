import { EmailTakenError, InvalidCredentialsError } from '@/app/accounts/errors.js';
import {
  EventNotFoundError,
  EventStartedError,
  PublishedEventDeletionError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import { AppError } from '@/app/shared/errors.js';

export type ApiError = Readonly<{ status: number; code: string }>;

const internalError: ApiError = { status: 500, code: 'internal_error' };

/**
 * Every error class of `app`, with its answer: the code of the contract or, said out loud, `internal_error` for what
 * the API never gets from its use cases. A class missing here fails tests/architecture (A22 of the spec of F04).
 */
export const apiErrorTable: ReadonlyMap<unknown, ApiError> = new Map<unknown, ApiError>([
  [EventNotAvailableError, { status: 404, code: 'event_not_available' }],
  [SoldOutError, { status: 409, code: 'sold_out' }],
  [EmailTakenError, internalError],
  [InvalidCredentialsError, internalError],
  [EventNotFoundError, internalError],
  [EventStartedError, internalError],
  [PublishedEventDeletionError, internalError],
  [StartAndVenueLockedError, internalError],
  [StartInPastError, internalError],
]);

/** Anything that is not a refusal of a use case, or has no line in the table, is a 500. */
export function translateApiError(error: unknown): ApiError {
  return (error instanceof AppError && apiErrorTable.get(error.constructor)) || internalError;
}

import { EmailTakenError, InvalidCredentialsError } from '@/app/accounts/errors.js';
import {
  DraftCancellationError,
  EventCancelledError,
  EventNotFoundError,
  EventStartedError,
  PublishedEventDeletionError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import { CapacityBelowOccupiedError, EventNotAvailableError, SoldOutError, TicketNotFoundError } from '@/app/sales/errors.js';
import { AppError, ContentionError } from '@/app/shared/errors.js';
import { ZodError } from 'zod';

export type ApiError = Readonly<{ status: number; code: string }>;

const internalError: ApiError = { status: 500, code: 'internal_error' };
const invalidRequest: ApiError = { status: 422, code: 'invalid_request' };

/**
 * What Fastify refuses in the body before the handler runs: it would answer 400, 413 or 415, and the contract has one
 * code for a body that is no good (A3 of the spec of F04). The other `FST_ERR_CTP_*` are mistakes of the setup.
 */
const bodyErrorCodes: ReadonlySet<unknown> = new Set([
  'FST_ERR_CTP_BODY_TOO_LARGE',
  'FST_ERR_CTP_EMPTY_JSON_BODY',
  'FST_ERR_CTP_INVALID_CONTENT_LENGTH',
  'FST_ERR_CTP_INVALID_JSON_BODY',
  'FST_ERR_CTP_INVALID_MEDIA_TYPE',
]);

/**
 * Every error class of `app`, with its answer: the code of the contract or, said out loud, `internal_error` for what
 * the API never gets from its use cases. A class missing here fails tests/architecture (A22 of the spec of F04).
 */
export const apiErrorTable: ReadonlyMap<unknown, ApiError> = new Map<unknown, ApiError>([
  [EventNotAvailableError, { status: 404, code: 'event_not_available' }],
  [SoldOutError, { status: 409, code: 'sold_out' }],
  [TicketNotFoundError, { status: 404, code: 'ticket_not_found' }],
  [ContentionError, internalError],
  [CapacityBelowOccupiedError, internalError],
  [EmailTakenError, internalError],
  [InvalidCredentialsError, internalError],
  [DraftCancellationError, internalError],
  [EventCancelledError, internalError],
  [EventNotFoundError, internalError],
  [EventStartedError, internalError],
  [PublishedEventDeletionError, internalError],
  [StartAndVenueLockedError, internalError],
  [StartInPastError, internalError],
]);

/** A body that does not become the order is a 422; any other failure, or a refusal with no line in the table, a 500. */
export function translateApiError(error: unknown): ApiError {
  if (error instanceof ZodError || isBodyError(error)) {
    return invalidRequest;
  }
  return (error instanceof AppError && apiErrorTable.get(error.constructor)) || internalError;
}

function isBodyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && bodyErrorCodes.has(error.code);
}

import { AppError } from '@/app/shared/errors.js';

/** Does not tell an event of another organizer from one that does not exist (R13). */
export class EventNotFoundError extends AppError {
  readonly category = 'not-found';

  constructor() {
    super('The organizer has no event with this id');
  }
}

export class StartInPastError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('The event must start in the future');
  }
}

/** A published event that has started is no longer edited (A11 of the spec of F03). */
export class EventStartedError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('The event has started and can no longer be edited');
  }
}

/** A published event keeps its start and venue (RN-03). */
export class StartAndVenueLockedError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('The start and venue of a published event do not change');
  }
}

/** Only a draft is deleted: a published event may have sales, and ends by cancelling (A24 of the spec of F03). */
export class PublishedEventDeletionError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('A published event cannot be deleted');
  }
}

/** A draft was never on sale: it is deleted, not cancelled (A1 of the spec of F07). */
export class DraftCancellationError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('A draft cannot be cancelled');
  }
}

/** Cancelling is for good (R11): no edition, publication or deletion after it (A7 of the spec of F07). */
export class EventCancelledError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('The event was cancelled and can no longer be changed');
  }
}

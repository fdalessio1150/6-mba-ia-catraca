import { AppError } from '@/app/shared/errors.js';

/** The event does not exist, is a draft, or is no longer on sale (R02). Nothing tells which. */
export class EventNotAvailableError extends AppError {
  readonly category = 'not-found';

  constructor() {
    super('The event is not on sale');
  }
}

/** Every seat is taken by a pending or confirmed ticket (R07). */
export class SoldOutError extends AppError {
  readonly category = 'conflict';

  constructor() {
    super('The event has no seats left');
  }
}

/** No ticket has this id, or the id is not even in the format of one. */
export class TicketNotFoundError extends AppError {
  readonly category = 'not-found';

  constructor() {
    super('The ticket does not exist');
  }
}

/**
 * The new capacity of an event is below the seats already taken (R03). `occupied` is the number of the pending and
 * confirmed tickets, which the page tells the organizer.
 */
export class CapacityBelowOccupiedError extends AppError {
  readonly category = 'rule-violated';

  constructor(readonly occupied: number) {
    super(`The capacity is below the ${occupied} seats taken`);
  }
}

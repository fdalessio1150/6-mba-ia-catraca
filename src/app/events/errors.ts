import { AppError } from '@/app/shared/errors.js';

/** Does not tell an event of another organizer from one that does not exist (R13). */
export class EventNotFoundError extends AppError {
  readonly category = 'not-found';

  constructor() {
    super('The organizer has no event with this id');
  }
}

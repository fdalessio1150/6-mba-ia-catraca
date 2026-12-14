import { AppError } from '@/app/shared/errors.js';

export class EmailTakenError extends AppError {
  readonly category = 'conflict';

  constructor() {
    // Without the e-mail, because the message may be logged.
    super('There is already an account with this e-mail');
  }
}

import { AppError } from '@/app/shared/errors.js';

export class EmailTakenError extends AppError {
  readonly category = 'conflict';

  constructor() {
    // Without the e-mail, because the message may be logged.
    super('There is already an account with this e-mail');
  }
}

/** Does not tell whether the e-mail or the password is wrong. */
export class InvalidCredentialsError extends AppError {
  readonly category = 'rule-violated';

  constructor() {
    super('Wrong e-mail or password');
  }
}

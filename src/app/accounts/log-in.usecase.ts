import type { AccountRepository } from '@/app/accounts/account.repository.js';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import type { LogInInput, LogInOutput } from '@/app/accounts/log-in.dto.js';
import { matchesPassword } from '@/app/accounts/password.js';
import { hashToken, openSession } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

export class LogInUseCase {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly sessions: SessionRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ email, password, previousToken, signal }: LogInInput): Promise<LogInOutput> {
    // Outside the transaction, which would hold a connection during the slow hash.
    const account = await this.accounts.findByEmail(email);
    // An unknown e-mail answers faster. Not disguised: the sign up already tells if an e-mail has an account.
    if (account === undefined || !(await matchesPassword(password, account.passwordHash))) {
      throw new InvalidCredentialsError();
    }
    const { token, session } = openSession(account.id, new Date());

    await this.unitOfWork.run(async () => {
      await this.sessions.deleteExpired(account.id);
      await this.sessions.delete(hashToken(previousToken));
      await this.sessions.save(session);
    }, { signal });
    return { token, expiresAt: session.expiresAt, role: account.role };
  }
}

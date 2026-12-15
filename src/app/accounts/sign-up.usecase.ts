import { createParticipant } from '@/app/accounts/account.js';
import type { AccountRepository } from '@/app/accounts/account.repository.js';
import { hashPassword } from '@/app/accounts/password.js';
import { hashToken, openSession } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';
import type { SignUpInput, SignUpOutput } from '@/app/accounts/sign-up.dto.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

export class SignUpUseCase {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly sessions: SessionRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ name, email, password, previousToken, signal }: SignUpInput): Promise<SignUpOutput> {
    // Outside the transaction, which would hold a connection during the slow hash.
    const passwordHash = await hashPassword(password);
    const account = createParticipant({ name, email, passwordHash });
    const { token, session } = openSession(account.id, new Date());

    await this.unitOfWork.run(async () => {
      await this.accounts.save(account);
      await this.sessions.delete(hashToken(previousToken));
      await this.sessions.save(session);
    }, { signal });
    return { token, expiresAt: session.expiresAt };
  }
}

import type { Session, SessionUser } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';

export class SessionInMemoryRepository implements SessionRepository {
  saved: Session[] = [];

  constructor(private readonly users: readonly SessionUser[] = []) {}

  async save(session: Session): Promise<void> {
    this.saved.push(session);
  }

  async delete(tokenHash: string): Promise<void> {
    this.saved = this.saved.filter((session) => session.tokenHash !== tokenHash);
  }

  async deleteExpired(accountId: string): Promise<void> {
    const now = new Date();
    this.saved = this.saved.filter((session) => session.accountId !== accountId || session.expiresAt > now);
  }

  async findUser(tokenHash: string): Promise<SessionUser | undefined> {
    const session = this.saved.find((saved) => saved.tokenHash === tokenHash && saved.expiresAt > new Date());
    return this.users.find(({ id }) => id === session?.accountId);
  }
}

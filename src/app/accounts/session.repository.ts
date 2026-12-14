import type { Session, SessionUser } from '@/app/accounts/session.js';

export interface SessionRepository {
  save(session: Session): Promise<void>;
  deleteExpired(accountId: string): Promise<void>;
  /** Only of a session that has not expired. */
  findUser(tokenHash: string): Promise<SessionUser | undefined>;
}

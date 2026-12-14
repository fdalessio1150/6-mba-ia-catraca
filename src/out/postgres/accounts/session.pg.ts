import type { Session, SessionUser } from '@/app/accounts/session.js';
import type { SessionRepository } from '@/app/accounts/session.repository.js';
import type { AccountRow } from '@/out/postgres/accounts/account.row.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class SessionPgRepository implements SessionRepository {
  constructor(private readonly db: Db) {}

  async save({ tokenHash, accountId, expiresAt }: Session): Promise<void> {
    await this.db.query('insert into sessions (token_hash, account_id, expires_at) values ($1, $2, $3)', [
      tokenHash,
      accountId,
      expiresAt,
    ]);
  }

  async delete(tokenHash: string): Promise<void> {
    await this.db.query('delete from sessions where token_hash = $1', [tokenHash]);
  }

  async deleteExpired(accountId: string): Promise<void> {
    await this.db.query('delete from sessions where account_id = $1 and expires_at <= now()', [accountId]);
  }

  async findUser(tokenHash: string): Promise<SessionUser | undefined> {
    const { rows } = await this.db.query<Pick<AccountRow, 'id' | 'role' | 'name'>>(
      `select accounts.id, accounts.role, accounts.name
         from sessions
         join accounts on accounts.id = sessions.account_id
        where sessions.token_hash = $1 and sessions.expires_at > now()`,
      [tokenHash],
    );
    const [row] = rows;
    return row && { id: row.id, role: row.role, name: row.name };
  }
}

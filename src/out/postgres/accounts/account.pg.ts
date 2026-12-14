import type { Account } from '@/app/accounts/account.js';
import type { AccountRepository } from '@/app/accounts/account.repository.js';
import { EmailTakenError } from '@/app/accounts/errors.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class AccountPgRepository implements AccountRepository {
  constructor(private readonly db: Db) {}

  async save({ id, role, name, email, passwordHash }: Account): Promise<void> {
    // Waits for a simultaneous insert of the same e-mail. A violation would put the e-mail in the log of PostgreSQL.
    const { rowCount } = await this.db.query(
      `insert into accounts (id, role, name, email, password_hash) values ($1, $2, $3, $4, $5)
         on conflict (email) do nothing`,
      [id, role, name, email, passwordHash],
    );
    if (rowCount === 0) {
      throw new EmailTakenError();
    }
  }
}

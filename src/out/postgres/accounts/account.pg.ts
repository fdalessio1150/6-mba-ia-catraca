import type { Account } from '@/app/accounts/account.js';
import type { AccountRepository } from '@/app/accounts/account.repository.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class AccountPgRepository implements AccountRepository {
  constructor(private readonly db: Db) {}

  async save({ id, role, name, email, passwordHash }: Account): Promise<void> {
    await this.db.query(
      'insert into accounts (id, role, name, email, password_hash) values ($1, $2, $3, $4, $5)',
      [id, role, name, email, passwordHash],
    );
  }
}

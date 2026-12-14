import type { Account } from '@/app/accounts/account.js';
import type { AccountRepository } from '@/app/accounts/account.repository.js';

export class AccountInMemoryRepository implements AccountRepository {
  readonly saved: Account[] = [];

  async save(account: Account): Promise<void> {
    this.saved.push(account);
  }
}

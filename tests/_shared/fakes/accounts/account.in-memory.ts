import type { Account } from '@/app/accounts/account.js';
import type { AccountRepository } from '@/app/accounts/account.repository.js';
import { EmailTakenError } from '@/app/accounts/errors.js';

export class AccountInMemoryRepository implements AccountRepository {
  readonly saved: Account[] = [];

  async save(account: Account): Promise<void> {
    if (this.saved.some(({ email }) => email === account.email)) {
      throw new EmailTakenError();
    }
    this.saved.push(account);
  }

  async findByEmail(email: string): Promise<Account | undefined> {
    return this.saved.find((account) => account.email === email);
  }
}

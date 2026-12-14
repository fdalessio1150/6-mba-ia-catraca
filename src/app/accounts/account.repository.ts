import type { Account } from '@/app/accounts/account.js';

export interface AccountRepository {
  /** Throws `EmailTakenError` if another account has the e-mail, even one being saved at the same time. */
  save(account: Account): Promise<void>;
  /** The e-mail as normalized by account.ts. */
  findByEmail(email: string): Promise<Account | undefined>;
}

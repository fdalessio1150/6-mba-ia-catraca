import type { Account } from '@/app/accounts/account.js';

export interface AccountRepository {
  save(account: Account): Promise<void>;
}

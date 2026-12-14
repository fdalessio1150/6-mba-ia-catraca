import type { Role } from '@/app/accounts/account.js';

export type AccountRow = Readonly<{
  id: string;
  role: Role;
  name: string;
  email: string;
  password_hash: string;
}>;

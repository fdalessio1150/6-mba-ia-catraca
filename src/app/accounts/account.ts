import { randomBytes } from 'node:crypto';
import { z } from 'zod';

export type Role = 'organizer' | 'participant';

export type Account = Readonly<{
  id: string;
  role: Role;
  name: string;
  email: string;
  passwordHash: string;
}>;

/** Without control characters: PostgreSQL refuses the null one, and the request would fail. */
export const accountName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^\P{Cc}*$/u);

export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** Only to create an account: in a log in, a short password is just a wrong one. */
export const newPassword = z.string().min(8);

type AccountData = Readonly<Pick<Account, 'name' | 'email' | 'passwordHash'>>;

export function createParticipant(data: AccountData): Account {
  return { id: createId(), role: 'participant', ...data };
}

/** Not offered by the product: the organizers come from the initial data. */
export function createOrganizer(data: AccountData): Account {
  return { id: createId(), role: 'organizer', ...data };
}

function createId(): string {
  return `usr_${randomBytes(12).toString('base64url')}`;
}

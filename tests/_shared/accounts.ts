import { randomUUID } from 'node:crypto';
import { onTestFinished } from 'vitest';
import { createOrganizer } from '@/app/accounts/account.js';
import { hashPassword } from '@/app/accounts/password.js';
import { Browser, type Page } from './browser.js';
import { createTestPool } from './database.js';

const database = createTestPool();

export type TestAccount = Readonly<{
  id: string;
  name: string;
  email: string;
  password: string;
  /** Already logged in. */
  browser: Browser;
  /** The answer of the form. */
  page: Page;
}>;

export function newEmail(): string {
  return `test-${randomUUID()}@example.com`;
}

/** A new participant, created by the form of the product. Deleted at the end of the test, if it passes. */
export async function signUpParticipant(
  chosen: Partial<Pick<TestAccount, 'name' | 'email' | 'password'>> & Readonly<{ next?: string }> = {},
  browser = new Browser(),
): Promise<TestAccount> {
  const fields = { name: 'Ana', email: newEmail(), password: 'segredo-123', ...chosen };
  const page = await browser.submit('/signup', fields);
  const { rows } = await database.query<{ id: string }>('select id from accounts where email = $1', [
    fields.email.trim().toLowerCase(),
  ]);
  const id = rows[0]?.id;
  if (id === undefined) {
    throw new Error(`The sign up created no account: ${page.status}\n${page.html}`);
  }
  deleteAccountWhenPassed(id);
  return { ...fields, id, browser, page };
}

/** A new organizer, saved in the database because the product signs up only participants. Deleted like a participant. */
export async function logInOrganizer(): Promise<TestAccount> {
  const fields = { name: 'Olga', email: newEmail(), password: 'segredo-456' };
  const { id, role, passwordHash } = createOrganizer({ ...fields, passwordHash: await hashPassword(fields.password) });
  await database.query('insert into accounts (id, role, name, email, password_hash) values ($1, $2, $3, $4, $5)', [
    id,
    role,
    fields.name,
    fields.email,
    passwordHash,
  ]);
  deleteAccountWhenPassed(id);
  const browser = new Browser();
  const page = await browser.submit('/login', { email: fields.email, password: fields.password });
  return { ...fields, id, browser, page };
}

/**
 * In the order in which the worker locks (A14 of the architecture): the charges, the tickets, the events, which hold the
 * account; the sessions go with it. What a failed test created stays, to be investigated.
 */
function deleteAccountWhenPassed(id: string): void {
  onTestFinished(async ({ task }) => {
    if (task.result?.state === 'pass') {
      const tickets = 'select id from tickets where account_id = $1 or event_id in (select id from events where organizer_id = $1)';
      await database.query(`delete from charges where ticket_id in (${tickets})`, [id]);
      await database.query(`delete from tickets where id in (${tickets})`, [id]);
      await database.query('delete from events where organizer_id = $1', [id]);
      await database.query('delete from accounts where id = $1', [id]);
    }
  });
}

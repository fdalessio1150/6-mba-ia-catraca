import { randomUUID } from 'node:crypto';
import { onTestFinished } from 'vitest';
import { Browser, type Page } from './browser.js';
import { createTestPool } from './database.js';

const database = createTestPool();

export type SignedUp = Readonly<{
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
  chosen: Partial<Pick<SignedUp, 'name' | 'email' | 'password'>> = {},
): Promise<SignedUp> {
  const fields = { name: 'Ana', email: newEmail(), password: 'segredo-123', ...chosen };
  const browser = new Browser();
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

/** The sessions go with it. What a failed test created stays, to be investigated. */
function deleteAccountWhenPassed(id: string): void {
  onTestFinished(async ({ task }) => {
    if (task.result?.state === 'pass') {
      await database.query('delete from accounts where id = $1', [id]);
    }
  });
}

import { afterEach, beforeEach, expect, test } from 'vitest';
import { captureLines, startStack, stopStack } from '../../scripts/lib.mjs';
import { logInOrganizer, signUpParticipant, type TestAccount } from '../_shared/accounts.js';
import { Browser } from '../_shared/browser.js';
import { queryOnce } from '../_shared/database.js';
import { createEvent } from '../_shared/events.js';
import { runningStack, webUrl } from '../_shared/stack.js';

const stack = runningStack();

beforeEach(async () => {
  await queryOnce('create table restart_probe (x int); insert into restart_probe values (42)');
});

afterEach(async () => {
  await queryOnce('drop table if exists restart_probe');
});

async function containers(): Promise<string[]> {
  const filter = `label=com.docker.compose.project=${stack.project}`;
  return (await captureLines('docker', ['ps', '-aq', '--filter', filter])).sort();
}

/** With the time each one was applied: the same rows mean that nothing was applied since. */
function appliedMigrations(): Promise<unknown[]> {
  return queryOnce('select name, applied_at from schema_migrations order by name');
}

function initialAccounts(): Promise<unknown[]> {
  return queryOnce("select * from accounts where email like '%@catraca.test' order by email");
}

async function expectStillLogsIn({ name, email, password, browser }: TestAccount): Promise<void> {
  // The session opened before.
  expect((await browser.open('/')).html).toContain(name);
  expect((await new Browser().submit('/login', { email, password })).status).toBe(303);
}

test('subir com tudo no ar não recria nenhum container nem aplica migração', async () => {
  const before = { containers: await containers(), migrations: await appliedMigrations() };
  expect(before.containers).toHaveLength(2);
  expect(before.migrations).not.toEqual([]);
  const accounts = await initialAccounts();
  expect(accounts).toHaveLength(3);
  const ana = await signUpParticipant({ name: 'Ana do reinício' });

  await startStack(stack);

  expect(await containers()).toEqual(before.containers);
  expect(await appliedMigrations()).toEqual(before.migrations);
  expect(await queryOnce('select x from restart_probe')).toEqual([{ x: 42 }]);
  expect(await initialAccounts()).toEqual(accounts);
  await expectStillLogsIn(ana);
});

test('derrubar e subir mantém os dados e não aplica migração', async () => {
  const migrations = await appliedMigrations();
  const accounts = await initialAccounts();
  expect(accounts).toHaveLength(3);
  const ana = await signUpParticipant({ name: 'Ana do reinício' });
  const olga = await logInOrganizer();
  const { path } = await createEvent(olga.browser, { name: 'Show do reinício' });
  expect((await olga.browser.submit(`${path}/publication`)).status).toBe(303);
  const before = { managed: await olga.browser.open(path), list: await olga.browser.open('/organizer/events') };

  await stopStack(stack);
  expect(await containers()).toEqual([]);
  await startStack(stack);

  expect((await fetch(`${webUrl()}/health`)).status).toBe(200);
  expect(await appliedMigrations()).toEqual(migrations);
  expect(await queryOnce('select x from restart_probe')).toEqual([{ x: 42 }]);
  expect(await initialAccounts()).toEqual(accounts);
  await expectStillLogsIn(ana);
  const managed = await olga.browser.open(path);
  expect(managed.status).toBe(200);
  expect(managed.html).toBe(before.managed.html);
  for (const text of ['Show do reinício', 'Publicado', '31/01/2099 às 21:00', 'R$ 100,00']) {
    expect(managed.html).toContain(text);
  }
  expect((await olga.browser.open('/organizer/events')).html).toBe(before.list.html);
});

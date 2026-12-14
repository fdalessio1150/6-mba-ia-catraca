import { afterEach, beforeEach, expect, test } from 'vitest';
import { captureLines, startStack, stopStack } from '../../scripts/lib.mjs';
import { queryOnce } from '../_shared/database.js';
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

test('subir com tudo no ar não recria nenhum container nem aplica migração', async () => {
  const before = { containers: await containers(), migrations: await appliedMigrations() };
  expect(before.containers).toHaveLength(4);
  expect(before.migrations).not.toEqual([]);

  await startStack(stack);

  expect(await containers()).toEqual(before.containers);
  expect(await appliedMigrations()).toEqual(before.migrations);
  expect(await queryOnce('select x from restart_probe')).toEqual([{ x: 42 }]);
});

test('derrubar e subir mantém os dados e não aplica migração', async () => {
  const migrations = await appliedMigrations();

  await stopStack(stack);
  expect(await containers()).toEqual([]);
  await startStack(stack);

  expect((await fetch(`${webUrl()}/health`)).status).toBe(200);
  expect(await appliedMigrations()).toEqual(migrations);
  expect(await queryOnce('select x from restart_probe')).toEqual([{ x: 42 }]);
});

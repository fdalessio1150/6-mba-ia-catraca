import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, expect, test } from 'vitest';
import { compose, readLogs } from '../../scripts/lib.mjs';
import { logInOrganizer, signUpParticipant } from '../_shared/accounts.js';
import type { Browser, Page } from '../_shared/browser.js';
import { runningStack } from '../_shared/stack.js';

const stack = runningStack();

afterEach(async () => {
  // Also when the test fails in the middle: the next ones need the database.
  expect(await compose(stack, ['up', '-d', '--wait', '--no-recreate', 'db'])).toBe(0);
});

function readAppLog(): Promise<string> {
  return readLogs(stack, ['app']);
}

async function openUntilOk(browser: Browser, path: string): Promise<Page> {
  const deadline = Date.now() + 30_000;
  let page = await browser.open(path);
  while (page.status !== 200 && Date.now() < deadline) {
    await sleep(500);
    page = await browser.open(path);
  }
  return page;
}

test('banco fora do ar: página de erro, log sem dados da conexão, e depois a mesma sessão funciona', async () => {
  const { browser: organizer } = await logInOrganizer();
  const { browser: participant } = await signUpParticipant();
  const before = (await readAppLog()).length;

  expect(await compose(stack, ['stop', 'db'])).toBe(0);
  const pages = await Promise.all([organizer.open('/organizer/events'), participant.open('/my-tickets')]);

  for (const page of pages) {
    // Never the log in, nor the 503 of the time limit.
    expect(page.status).toBe(500);
    expect(page.html).toContain('Não foi possível concluir. Tente de novo.');
    // Without knowing who asks, the header has only the name of the product.
    expect(page.html).not.toContain('<nav');
  }
  const log = (await readAppLog()).slice(before);
  const errors = log.split('\n').filter((line) => line.includes('"msg":"page failed"'));
  expect(errors).toHaveLength(pages.length);
  expect(log).not.toMatch(/secretKey|_activeQuery|password/);

  expect(await compose(stack, ['start', 'db'])).toBe(0);

  expect((await openUntilOk(organizer, '/organizer/events')).status).toBe(200);
  expect((await openUntilOk(participant, '/my-tickets')).status).toBe(200);
});

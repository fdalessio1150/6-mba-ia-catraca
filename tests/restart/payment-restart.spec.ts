import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { expect, test } from 'vitest';
import { compose, readLogs, startStack } from '../../scripts/lib.mjs';
import { logInOrganizer } from '../_shared/accounts.js';
import { queryOnce } from '../_shared/database.js';
import { createEvent, publishEvent } from '../_shared/events.js';
import { purchaseOk, ticketStatusOf, waitForStatus } from '../_shared/partner-api.js';
import { databaseUrl, runningStack } from '../_shared/stack.js';

const stack = runningStack();

async function publishedEvent(capacity: number) {
  const { browser } = await logInOrganizer();
  const event = await createEvent(browser, { capacity: String(capacity) });
  await publishEvent(browser, event);
  return event;
}

/** The ids come from the product, never from outside. */
function chargeOf(ticketId: string): Promise<{ processed: boolean; due: boolean }[]> {
  return queryOnce(
    `select processed_at is not null as processed, respond_at <= now() as due from charges where ticket_id = '${ticketId}'`,
  ) as Promise<{ processed: boolean; due: boolean }[]>;
}

async function appLines(containing: string): Promise<string[]> {
  return (await readLogs(stack, ['app'])).split('\n').filter((line) => line.includes(containing));
}

/**
 * The slow card (0003) answers in 3 to 3,8 s in the gates (A11): the app goes down well before that, and the charge is
 * due only while it is down.
 */
test('CA-35: o pendente sobrevive a derrubar e subir o app e termina com o resultado do final (M23)', async () => {
  const event = await publishedEvent(2);
  const { ticketId } = await purchaseOk(event.id, { card: '4000000000000003' });

  expect(await compose(stack, ['stop', 'app'])).toBe(0);

  // Not answered before it went down, or the test would prove nothing.
  expect(await chargeOf(ticketId)).toEqual([{ processed: false, due: false }]);
  // The answer is due while nobody is there to give it.
  for (let attempt = 0; attempt < 100 && !(await chargeOf(ticketId))[0]?.due; attempt++) {
    await sleep(100);
  }
  expect(await chargeOf(ticketId)).toEqual([{ processed: false, due: true }]);
  expect(await queryOnce(`select status from tickets where id = '${ticketId}'`)).toEqual([{ status: 'pending' }]);

  // The same code as `npm run up`.
  await startStack(stack);

  // The first sweep after the start answers it.
  await waitForStatus(ticketId, 'confirmed', { since: Date.now(), timeoutMs: 15_000 });
  expect(await chargeOf(ticketId)).toEqual([{ processed: true, due: true }]);
  expect(await appLines(`"ticketId":"${ticketId}","status":"confirmed"`)).toHaveLength(1);
});

/** One connection of its own holds the row of the event, as a long edit would, and the worker waits for it (A12). */
test('a trava do evento presa faz a resposta falhar, e a varredura seguinte a aplica quando ela solta (M22)', async () => {
  const event = await publishedEvent(2);
  const failuresBefore = (await appLines('"msg":"payment not applied"')).length;
  const { ticketId } = await purchaseOk(event.id, { card: '4000000000000003' });

  const holder = new pg.Client({ connectionString: databaseUrl() });
  await holder.connect();
  try {
    await holder.query('begin');
    await holder.query('select id from events where id = $1 for update', [event.id]);
    expect(await chargeOf(ticketId)).toEqual([{ processed: false, due: false }]);

    // It is due in 3 s, and then waits for the lock until the timeout of 5 s.
    let failures: string[] = [];
    for (let attempt = 0; attempt < 200 && failures.length === 0; attempt++) {
      await sleep(100);
      failures = (await appLines('"msg":"payment not applied"')).slice(failuresBefore);
    }
    expect(failures).not.toEqual([]);
    expect(failures[0]).toContain('lock timeout');
    expect(await ticketStatusOf(ticketId)).toBe('pending');
    expect(await chargeOf(ticketId)).toEqual([{ processed: false, due: true }]);
  } finally {
    await holder.query('rollback');
    await holder.end();
  }

  await waitForStatus(ticketId, 'confirmed', { since: Date.now(), timeoutMs: 10_000 });
  expect(await chargeOf(ticketId)).toEqual([{ processed: true, due: true }]);
  expect(await appLines(`"ticketId":"${ticketId}","status":"confirmed"`)).toHaveLength(1);
});

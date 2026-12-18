import { randomInt, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { readLogs } from '../../../scripts/lib.mjs';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createTestPool } from '../../_shared/database.js';
import { createEvent, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, purchaseOk, ticketStatusOf, waitForStatus } from '../../_shared/partner-api.js';
import { runningStack } from '../../_shared/stack.js';

const database = createTestPool();

async function organizerWithEvent(capacity: number) {
  const organizer = await logInOrganizer();
  const event = await createEvent(organizer.browser, { capacity: String(capacity) });
  await publishEvent(organizer.browser, event);
  return { organizer, event };
}

/** In the gates, the answers are a tenth of the draft's: fast ones in 0,2 to 0,4 s, slow ones in 3 to 3,8 s (A11). */
describe('o worker responde pelo final do cartão', () => {
  test('0001 confirma: pendente na compra, confirmado logo depois (M17)', async () => {
    const { event } = await organizerWithEvent(2);

    const since = Date.now();
    const { ticketId, status } = await purchaseOk(event.id, { card: '4000000000000001' });
    const elapsed = await waitForStatus(ticketId, 'confirmed', { since });

    expect(status).toBe('pending');
    expect(elapsed).toBeGreaterThanOrEqual(200);
    expect(elapsed).toBeLessThan(2000);
    expect(await availableSeatsOf(event.id)).toBe(1);
  });

  test.each(['4000000000000002', '4000000000000009'])(
    'final fora da tabela ou 0002, cartão %s, recusa e devolve a vaga (M18)',
    async (card) => {
      const { event } = await organizerWithEvent(2);

      const since = Date.now();
      const { ticketId, status } = await purchaseOk(event.id, { card });
      expect(await availableSeatsOf(event.id)).toBe(1);
      const elapsed = await waitForStatus(ticketId, 'declined', { since });

      expect(status).toBe('pending');
      expect(elapsed).toBeGreaterThanOrEqual(200);
      expect(elapsed).toBeLessThan(2000);
      expect(await availableSeatsOf(event.id)).toBe(2);
    },
  );

  test('0003 confirma depois de 3 s, e só depois (M19)', async () => {
    const { event } = await organizerWithEvent(2);

    const since = Date.now();
    const { ticketId, status } = await purchaseOk(event.id, { card: '4000000000000003' });
    await sleep(1500);
    expect(await ticketStatusOf(ticketId)).toBe('pending');
    const elapsed = await waitForStatus(ticketId, 'confirmed', { since });

    expect(status).toBe('pending');
    expect(elapsed).toBeGreaterThanOrEqual(3000);
    expect(elapsed).toBeLessThan(5000);
  });

  test('0004 recusa depois de 3 s, segurando a vaga até lá, e a vaga volta a vender (M20, M11)', async () => {
    const { event } = await organizerWithEvent(1);

    const since = Date.now();
    const { ticketId } = await purchaseOk(event.id, { card: '4000000000000004' });
    expect(await availableSeatsOf(event.id)).toBe(0);
    const elapsed = await waitForStatus(ticketId, 'declined', { since });

    expect(elapsed).toBeGreaterThanOrEqual(3000);
    expect(elapsed).toBeLessThan(5000);
    expect(await availableSeatsOf(event.id)).toBe(1);
    const again = await purchaseOk(event.id, { card: '4000000000000001' });
    expect(again.status).toBe('pending');
    await waitForStatus(again.ticketId, 'confirmed', { since: Date.now() });
    expect(await availableSeatsOf(event.id)).toBe(0);
  });
});

/** The lines of the worker about a ticket, as the JSON of the log: the requests that mention the ticket are not of the worker. */
async function workerLogsNow(ticketId: string): Promise<Record<string, unknown>[]> {
  return (await readLogs(runningStack(), ['app']))
    .split('\n')
    .filter((line) => line.includes(ticketId) && line.includes('"msg":"payment '))
    .map((line) => ({ ...(JSON.parse(line.slice(line.indexOf('{'))) as object), raw: line }));
}

/**
 * The same, once they show up: the worker writes the line after the transaction that the test waits for, and the log
 * of the container comes a little later still. Gives up after 5 s, with what there is.
 */
async function workerLogs(ticketId: string): Promise<Record<string, unknown>[]> {
  let lines = await workerLogsNow(ticketId);
  for (let attempt = 0; attempt < 50 && lines.length === 0; attempt++) {
    await sleep(100);
    lines = await workerLogsNow(ticketId);
  }
  return lines;
}

/** An event that already started: nothing sells it any more, which the answer of the gateway does not care about (A20). */
async function insertStartedEvent(organizerId: string): Promise<string> {
  const id = `evt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
  await database.query(
    `insert into events (id, organizer_id, name, venue, starts_at, capacity, price_cents, status)
     values ($1, $2, 'Já começou', 'Bar', now() - interval '1 hour', 5, 1000, 'published')`,
    [id, organizerId],
  );
  return id;
}

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode(): string {
  return Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
}

async function insertDueCharge(
  eventId: string,
  status: 'pending' | 'confirmed' | 'declined',
  approved: boolean,
): Promise<string> {
  const ticketId = `tkt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
  await database.query(
    `insert into tickets (id, event_id, code, status, price_cents, buyer_email)
     values ($1, $2, $3, $4, 1000, 'probe@example.com')`,
    [ticketId, eventId, newCode(), status],
  );
  await database.query(
    "insert into charges (ticket_id, approved, respond_at) values ($1, $2, now() - interval '1 second')",
    [ticketId, approved],
  );
  return ticketId;
}

async function waitForProcessed(ticketId: string): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const { rows } = await database.query('select 1 from charges where ticket_id = $1 and processed_at is not null', [
      ticketId,
    ]);
    if (rows.length === 1) {
      return;
    }
    await sleep(25);
  }
  throw new Error(`The charge of ${ticketId} was not processed`);
}

describe('o que o worker aplica e o que ele ignora', () => {
  test('a cobrança vencida de um evento que já começou ainda é aplicada (A20)', async () => {
    const { id: organizerId } = await logInOrganizer();
    const eventId = await insertStartedEvent(organizerId);
    const ticketId = await insertDueCharge(eventId, 'pending', true);

    await waitForProcessed(ticketId);

    expect(await ticketStatusOf(ticketId)).toBe('confirmed');
  });

  test('a resposta de um ingresso que já saiu de pending não muda nada: cobrança processada e log "payment ignored" (M21)', async () => {
    const { id: organizerId } = await logInOrganizer();
    const eventId = await insertStartedEvent(organizerId);
    const ticketId = await insertDueCharge(eventId, 'confirmed', false);

    await waitForProcessed(ticketId);

    expect(await ticketStatusOf(ticketId)).toBe('confirmed');
    const logs = await workerLogs(ticketId);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ msg: 'payment ignored', ticketId });
  });

  test('o log da resposta aplicada tem o ingresso e o status, e nada do comprador nem do cartão', async () => {
    const { event } = await organizerWithEvent(2);
    const { ticketId } = await purchaseOk(event.id, { card: '4000000000000002', email: 'segredo@example.com' });

    await waitForStatus(ticketId, 'declined', { since: Date.now() });

    const logs = await workerLogs(ticketId);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ msg: 'payment applied', ticketId, status: 'declined' });
    const raw = String(logs[0]?.['raw']);
    expect(raw).not.toContain('segredo@example.com');
    expect(raw).not.toContain('4000000000000002');
  });
});

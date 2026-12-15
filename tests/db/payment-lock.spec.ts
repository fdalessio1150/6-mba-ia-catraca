import { randomInt, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { afterAll, expect, test } from 'vitest';
import { ApplyDuePaymentUseCase } from '@/app/sales/apply-due-payment.usecase.js';
import { EventPgRepository } from '@/out/postgres/events/event.pg.js';
import { ChargePgRepository } from '@/out/postgres/sales/charge.pg.js';
import { TicketPgRepository } from '@/out/postgres/sales/ticket.pg.js';
import { Db } from '@/out/postgres/transaction-context.js';
import { PgUnitOfWork } from '@/out/postgres/unit-of-work.pg.js';
import { logInOrganizer } from '../_shared/accounts.js';
import { createTestPool } from '../_shared/database.js';
import { databaseUrl } from '../_shared/stack.js';

const pool = createTestPool();
const db = new Db(pool);
const applyDuePayment = new ApplyDuePaymentUseCase(
  new EventPgRepository(db),
  new TicketPgRepository(db),
  new ChargePgRepository(db),
  new PgUnitOfWork(db),
);

afterAll(() => pool.end());

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

async function insertEvent(organizerId: string): Promise<string> {
  const id = `evt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
  await pool.query(
    `insert into events (id, organizer_id, name, venue, starts_at, capacity, price_cents, status)
     values ($1, $2, 'Probe', 'Probe', '2099-01-31T21:00:00-03:00', 10, 1000, 'published')`,
    [id, organizerId],
  );
  return id;
}

/** `respondAt` is an SQL expression: the charge is due when it is in the past. */
async function insertPendingTicketWithDueCharge(eventId: string, respondAt = "now() - interval '1 second'"): Promise<string> {
  const id = `tkt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
  const code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
  await pool.query(
    `insert into tickets (id, event_id, code, status, price_cents, buyer_email)
     values ($1, $2, $3, 'pending', 1000, 'probe@example.com')`,
    [id, eventId, code],
  );
  await pool.query(`insert into charges (ticket_id, approved, respond_at) values ($1, true, ${respondAt})`, [id]);
  return id;
}

async function statusOf(ticketId: string): Promise<string | undefined> {
  const { rows } = await pool.query<{ status: string }>('select status from tickets where id = $1', [ticketId]);
  return rows[0]?.status;
}

/** Until the use case has nothing to do: the sweep of a worker. */
async function sweep(): Promise<string[]> {
  const taken = new Set<string>();
  const applied: string[] = [];
  for (;;) {
    const output = await applyDuePayment.execute({ taken });
    if (output.result === 'nothing-to-do') {
      return applied;
    }
    applied.push(output.ticketId);
  }
}

test('uma cobrança que outro worker está aplicando não é esperada nem pega: a varredura segue com as outras (M24)', async () => {
  const { id: organizerId } = await logInOrganizer();
  const eventId = await insertEvent(organizerId);
  // `held` is not due yet: the worker of the app, sweeping all the time, must not apply it before the other worker holds it.
  const [held, free] = [
    await insertPendingTicketWithDueCharge(eventId, "now() + interval '1 hour'"),
    await insertPendingTicketWithDueCharge(eventId),
  ];
  // Another worker (the one of another pod, or the one of the app) in the middle of applying `held`.
  const other = new pg.Client({ connectionString: databaseUrl() });
  await other.connect();
  try {
    await other.query('begin');
    // Holds the row and makes it due, but only inside this transaction: it ends by rollback.
    await other.query("update charges set respond_at = now() - interval '1 second' where ticket_id = $1", [held]);

    const started = Date.now();
    const applied = await sweep();

    // Without `skip locked` the sweep would wait for the lock, until the timeout of the test.
    expect(Date.now() - started).toBeLessThan(3000);
    expect(applied).not.toContain(held);
    expect(await statusOf(held)).toBe('pending');
    // Taken by this sweep or, in the meantime, by the worker of the app: applied once, either way.
    for (let attempt = 0; attempt < 100 && (await statusOf(free)) === 'pending'; attempt++) {
      await sleep(25);
    }
    expect(await statusOf(free)).toBe('confirmed');
  } finally {
    await other.query('rollback');
    await other.end();
  }

  // The lock was released without applying, and the charge is due now: the next sweep, or the worker of the app, applies it.
  await pool.query("update charges set respond_at = now() - interval '1 second' where ticket_id = $1", [held]);
  for (let attempt = 0; attempt < 100 && (await statusOf(held)) === 'pending'; attempt++) {
    await sweep();
    await sleep(25);
  }
  expect(await statusOf(held)).toBe('confirmed');
});

test('dois workers varrendo ao mesmo tempo aplicam cada cobrança uma vez só', async () => {
  const { id: organizerId } = await logInOrganizer();
  const eventId = await insertEvent(organizerId);
  const tickets = await Promise.all(Array.from({ length: 6 }, () => insertPendingTicketWithDueCharge(eventId)));

  const [first, second] = await Promise.all([sweep(), sweep()]);

  // The worker of the app may take some too: what two sweeps took is never the same ticket.
  expect(first.filter((ticketId) => second.includes(ticketId))).toEqual([]);
  for (const ticketId of tickets) {
    for (let attempt = 0; attempt < 100 && (await statusOf(ticketId)) === 'pending'; attempt++) {
      await sleep(25);
    }
    expect(await statusOf(ticketId)).toBe('confirmed');
  }
});

import { randomUUID } from 'node:crypto';
import { afterAll, expect, test } from 'vitest';
import { PurchaseTicketUseCase } from '@/app/sales/purchase-ticket.usecase.js';
import type { PaymentGateway } from '@/app/sales/payment.gateway.js';
import { EventPgRepository } from '@/out/postgres/events/event.pg.js';
import { ChargePgRepository } from '@/out/postgres/sales/charge.pg.js';
import { TicketPgRepository } from '@/out/postgres/sales/ticket.pg.js';
import { Db } from '@/out/postgres/transaction-context.js';
import { PgUnitOfWork } from '@/out/postgres/unit-of-work.pg.js';
import { logInOrganizer } from '../_shared/accounts.js';
import { createTestPool } from '../_shared/database.js';

const pool = createTestPool();
const db = new Db(pool);

afterAll(() => pool.end());

/** Answers, and the deadline of the request ends in the middle of the purchase, with everything but the commit done. */
class DeadlineGateway implements PaymentGateway {
  constructor(
    private readonly controller: AbortController,
    private readonly reason: Error,
  ) {}

  decide() {
    this.controller.abort(this.reason);
    return { approved: true, respondAt: new Date() };
  }
}

async function countOf(table: 'tickets' | 'charges', eventId: string): Promise<number> {
  const sql =
    table === 'tickets'
      ? 'select count(*)::int as n from tickets where event_id = $1'
      : 'select count(*)::int as n from charges join tickets on tickets.id = charges.ticket_id where tickets.event_id = $1';
  return (await pool.query<{ n: number }>(sql, [eventId])).rows[0]?.n ?? -1;
}

test('o prazo do pedido estoura com a compra por gravar: a transação é desfeita, e nenhum ingresso nem cobrança fica (M14)', async () => {
  const { id: organizerId } = await logInOrganizer();
  const eventId = `evt_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
  await pool.query(
    `insert into events (id, organizer_id, name, venue, starts_at, capacity, price_cents, status)
     values ($1, $2, 'Probe', 'Probe', '2099-01-31T21:00:00-03:00', 10, 1000, 'published')`,
    [eventId, organizerId],
  );
  const controller = new AbortController();
  const reason = new Error('prazo do pedido');
  const purchase = new PurchaseTicketUseCase(
    new EventPgRepository(db),
    new TicketPgRepository(db),
    new ChargePgRepository(db),
    new DeadlineGateway(controller, reason),
    new PgUnitOfWork(db),
  );

  await expect(
    purchase.execute({
      eventId,
      cardNumber: '4000000000000001',
      buyer: { email: 'probe@example.com' },
      signal: controller.signal,
    }),
  ).rejects.toBe(reason);

  expect(await countOf('tickets', eventId)).toBe(0);
  expect(await countOf('charges', eventId)).toBe(0);
});

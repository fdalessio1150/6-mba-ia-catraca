import { randomInt, randomUUID } from 'node:crypto';
import { afterAll, expect, test } from 'vitest';
import { TicketPgRepository } from '@/out/postgres/sales/ticket.pg.js';
import { Db } from '@/out/postgres/transaction-context.js';
import { logInOrganizer } from '../_shared/accounts.js';
import { createTestPool } from '../_shared/database.js';

const pool = createTestPool();
const tickets = new TicketPgRepository(new Db(pool));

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

async function insertTicket(eventId: string, status: 'pending' | 'confirmed' | 'declined'): Promise<void> {
  const code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
  await pool.query(
    `insert into tickets (id, event_id, code, status, price_cents, buyer_email)
     values ($1, $2, $3, $4, 1000, 'probe@example.com')`,
    [`tkt_${randomUUID().replaceAll('-', '').slice(0, 16)}`, eventId, code, status],
  );
}

test('as ocupadas de cada evento são os ingressos pendentes e confirmados, numa consulta só; o recusado não conta (R05)', async () => {
  const { id: organizerId } = await logInOrganizer();
  const [busy, declinedOnly, empty] = [
    await insertEvent(organizerId),
    await insertEvent(organizerId),
    await insertEvent(organizerId),
  ];
  for (const status of ['pending', 'pending', 'confirmed', 'declined'] as const) {
    await insertTicket(busy, status);
  }
  await insertTicket(declinedOnly, 'declined');

  const occupied = await tickets.occupiedSeats([busy, declinedOnly, empty]);

  expect(occupied.get(busy)).toBe(3);
  expect(occupied.get(declinedOnly) ?? 0).toBe(0);
  expect(occupied.get(empty) ?? 0).toBe(0);
});

test('só os eventos pedidos, e nenhum pedido dá nada', async () => {
  const { id: organizerId } = await logInOrganizer();
  const [asked, other] = [await insertEvent(organizerId), await insertEvent(organizerId)];
  await insertTicket(asked, 'confirmed');
  await insertTicket(other, 'confirmed');

  expect([...(await tickets.occupiedSeats([asked]))]).toEqual([[asked, 1]]);
  expect((await tickets.occupiedSeats([])).size).toBe(0);
});

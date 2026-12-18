import { describe, expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { availableSeats, buyerEmail, cardNumber, createPendingTicket } from '@/app/sales/ticket.js';

describe('availableSeats (R05)', () => {
  const published = (capacity: number) => ({ capacity, status: 'published' }) as const;

  test.each([
    [50, 0, 50],
    [50, 12, 38],
    [5, 5, 0],
  ])('lotação %i com %i ocupadas: sobram %i', (capacity, occupied, expected) => {
    expect(availableSeats(published(capacity), occupied)).toBe(expected);
  });

  test('ocupadas acima da lotação não dão número negativo', () => {
    expect(availableSeats(published(2), 3)).toBe(0);
  });

  test.each([0, 12, 50])('no evento cancelado são zero, com %i ocupadas (A9 da spec da F07)', (occupied) => {
    expect(availableSeats({ capacity: 50, status: 'cancelled' }, occupied)).toBe(0);
  });
});

describe('cardNumber (R06)', () => {
  test.each(['4000000000000001', '0000000000000000', '4000000000000002'])('%s vale', (card) => {
    expect(cardNumber.safeParse(card).success).toBe(true);
  });

  test.each([
    '',
    '123',
    '40000000000000011',
    '4000 0000 0000 0001',
    '4000-0000-0000-0001',
    '400000000000000a',
    ' 4000000000000001',
    '4000000000000001\n',
    '４０００００００００００００１',
  ])('%j não vale', (card) => {
    expect(cardNumber.safeParse(card).success).toBe(false);
  });

  test('só texto vale, não número', () => {
    expect(cardNumber.safeParse(4000000000000001).success).toBe(false);
  });
});

describe('buyerEmail (A4 da spec da F04)', () => {
  test('vale como veio, sem tirar espaços nem mudar maiúsculas', () => {
    expect(buyerEmail.parse('Ana@Example.com')).toBe('Ana@Example.com');
    expect(buyerEmail.safeParse(' ana@example.com').success).toBe(false);
  });

  test.each(['', 'ana@', 'ana', '@example.com', 'ana@@example.com'])('%j não vale', (email) => {
    expect(buyerEmail.safeParse(email).success).toBe(false);
  });

  test('até 254 caracteres', () => {
    const domain = `${'a'.repeat(60)}.${'b'.repeat(60)}.${'c'.repeat(60)}.com`;
    const at254 = `${'x'.repeat(254 - domain.length - 1)}@${domain}`;
    expect(at254).toHaveLength(254);

    expect(buyerEmail.safeParse(at254).success).toBe(true);
    expect(buyerEmail.safeParse(`x${at254}`).success).toBe(false);
  });
});

describe('createPendingTicket (R06, R09)', () => {
  const event: Event = {
    id: 'evt_aaaaaaaaaaaaaaaa',
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar',
    capacity: 5,
    priceCents: 12345,
    status: 'published',
  };

  test('nasce pendente, com o preço atual do evento e o comprador', () => {
    const ticket = createPendingTicket(event, { email: 'ana@example.com' });

    expect(ticket).toMatchObject({
      eventId: event.id,
      status: 'pending',
      priceCents: 12345,
      buyer: { email: 'ana@example.com' },
    });
  });

  test('o id tem o prefixo tkt_ e 16 caracteres, e o código tem 8 do alfabeto sem 0, O, 1 e I', () => {
    const tickets = Array.from({ length: 200 }, () => createPendingTicket(event, { accountId: 'usr_2' }));

    for (const { id, code, buyer } of tickets) {
      expect(id).toMatch(/^tkt_[\w-]{16}$/);
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      expect(buyer).toEqual({ accountId: 'usr_2' });
    }
    expect(new Set(tickets.map(({ id }) => id)).size).toBe(200);
    expect(new Set(tickets.map(({ code }) => code)).size).toBe(200);
  });
});

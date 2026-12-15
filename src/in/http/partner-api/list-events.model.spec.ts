import { expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { listEventsResponse } from '@/in/http/partner-api/list-events.model.js';

const event: Event = {
  id: 'evt_abcdefghijklmnop',
  organizerId: 'usr_1',
  name: 'Jazz no Porto',
  startsAt: new Date('2026-12-05T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 50,
  priceCents: 10050,
  status: 'published',
};

test('cada evento tem exatamente os cinco campos do contrato, com a data de Brasília, sem milissegundos', () => {
  expect(listEventsResponse([{ event, availableSeats: 7 }])).toEqual([
    {
      id: 'evt_abcdefghijklmnop',
      name: 'Jazz no Porto',
      startsAt: '2026-12-05T21:00:00-03:00',
      priceCents: 10050,
      availableSeats: 7,
    },
  ]);
});

test('o início vem em Brasília também quando o banco o entrega em outro fuso e com milissegundos', () => {
  const [item] = listEventsResponse([{ event: { ...event, startsAt: new Date('2027-01-01T02:30:15.123Z') }, availableSeats: 1 }]);

  expect(item?.startsAt).toBe('2026-12-31T23:30:15-03:00');
});

test('nenhum à venda: lista vazia (PRD A9)', () => {
  expect(listEventsResponse([])).toEqual([]);
});

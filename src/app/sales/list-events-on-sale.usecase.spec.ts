import { expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { ListEventsOnSaleUseCase } from '@/app/sales/list-events-on-sale.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';

function event(id: string, capacity: number): Event {
  return {
    id,
    organizerId: 'usr_1',
    name: id,
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity,
    priceCents: 10000,
    status: 'published',
  };
}

function listOnSale(events: readonly Event[], occupied: Readonly<Record<string, number>>) {
  const repository = new EventInMemoryRepository();
  repository.onSale.push(...events);
  const tickets = new TicketInMemoryRepository(new Map(Object.entries(occupied)));
  return new ListEventsOnSaleUseCase(repository, tickets).execute();
}

test('cada evento à venda vem com lotação menos ocupadas, na ordem em que a consulta o devolveu', async () => {
  const [a, b, c] = [event('evt_a', 5), event('evt_b', 2), event('evt_c', 10)];

  const { events } = await listOnSale([a, b, c], { evt_a: 3, evt_b: 2 });

  expect(events).toEqual([
    { event: a, availableSeats: 2 },
    { event: b, availableSeats: 0 },
    { event: c, availableSeats: 10 },
  ]);
});

test('nenhum à venda: lista vazia, sem consultar as vagas', async () => {
  const tickets = new TicketInMemoryRepository(new Map());
  const useCase = new ListEventsOnSaleUseCase(new EventInMemoryRepository(), tickets);

  expect(await useCase.execute()).toEqual({ events: [] });
  expect(tickets.queries).toEqual([]);
});

test('as ocupadas são pedidas numa consulta só, com o id de todos', async () => {
  const tickets = new TicketInMemoryRepository(new Map());
  const repository = new EventInMemoryRepository();
  repository.onSale.push(event('evt_a', 5), event('evt_b', 5));

  await new ListEventsOnSaleUseCase(repository, tickets).execute();

  expect(tickets.queries).toEqual([['evt_a', 'evt_b']]);
});

import { describe, expect, test } from 'vitest';
import type { Event } from '@/app/events/event.js';
import { EventNotAvailableError } from '@/app/sales/errors.js';
import { GetEventOnSaleUseCase } from '@/app/sales/get-event-on-sale.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';

const event: Event = {
  id: 'evt_aaaaaaaaaaaaaaaa',
  organizerId: 'usr_1',
  name: 'Jazz',
  startsAt: new Date('2099-01-31T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 5,
  priceCents: 10000,
  status: 'published',
};

function setUp(occupied: Readonly<Record<string, number>> = {}) {
  const events = new EventInMemoryRepository();
  events.onSale.push(event);
  const tickets = new TicketInMemoryRepository(new Map(Object.entries(occupied)));
  return { events, tickets, useCase: new GetEventOnSaleUseCase(events, tickets) };
}

describe('o evento à venda', () => {
  test('vem com lotação menos ocupadas, contadas só para ele', async () => {
    const { useCase, tickets } = setUp({ [event.id]: 3 });

    expect(await useCase.execute({ eventId: event.id })).toStrictEqual({ event, availableSeats: 2 });
    expect(tickets.queries).toEqual([[event.id]]);
  });

  test('sem vaga: 0 vagas, e não um erro (M4)', async () => {
    const { useCase } = setUp({ [event.id]: 5 });

    expect(await useCase.execute({ eventId: event.id })).toMatchObject({ availableSeats: 0 });
  });

  test('é buscado pela regra "à venda", sem a trava', async () => {
    const { useCase, events } = setUp();

    await useCase.execute({ eventId: event.id });

    expect(events.foundOnSale).toEqual([event.id]);
    expect(events.lockedOnSale).toEqual([]);
  });
});

describe('fora da venda (M8)', () => {
  test('o id no formato que a regra não devolve: EventNotAvailableError, sem contar vagas', async () => {
    const { useCase, tickets } = setUp();

    await expect(useCase.execute({ eventId: 'evt_naoexiste0000000' })).rejects.toBeInstanceOf(EventNotAvailableError);
    expect(tickets.queries).toEqual([]);
  });

  test.each(['', '✓', '\0', 'evt_curto', 'tkt_aaaaaaaaaaaaaaaa', `${event.id}a`])(
    'id %j fora do formato não chega ao repositório',
    async (eventId) => {
      const { useCase, events } = setUp();

      await expect(useCase.execute({ eventId })).rejects.toBeInstanceOf(EventNotAvailableError);
      expect(events.foundOnSale).toEqual([]);
    },
  );
});

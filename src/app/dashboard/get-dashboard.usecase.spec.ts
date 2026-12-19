import { expect, test } from 'vitest';
import { GetDashboardUseCase } from '@/app/dashboard/get-dashboard.usecase.js';
import { EventNotFoundError } from '@/app/events/errors.js';
import { createDraft } from '@/app/events/event.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';

const event = createDraft(
  {
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 5,
    priceCents: 10_000,
  },
  new Date(),
);

async function setUp() {
  const events = new EventInMemoryRepository();
  await events.save(event);
  const tickets = new TicketInMemoryRepository(new Map());
  return { tickets, getDashboard: new GetDashboardUseCase(events, tickets) };
}

test('devolve ao dono os seis números do evento', async () => {
  const { tickets, getDashboard } = await setUp();
  tickets.sales.set(event.id, {
    event: { capacity: 5, status: 'published' },
    occupied: 3,
    confirmed: 2,
    pending: 1,
    checkedIn: 1,
    revenueCents: 20_000,
    refunded: 0,
  });

  expect(await getDashboard.execute({ eventId: event.id, organizerId: 'usr_1' })).toEqual({
    dashboard: { confirmed: 2, pending: 1, checkedIn: 1, availableSeats: 2, revenueCents: 20_000, refunded: 0 },
  });
  expect(tickets.salesQueries).toEqual([event.id]);
});

test('o de outro organizador é recusado como o que não existe, sem chegar a contar (R13)', async () => {
  const { tickets, getDashboard } = await setUp();

  await expect(getDashboard.execute({ eventId: event.id, organizerId: 'usr_2' })).rejects.toThrow(EventNotFoundError);
  await expect(getDashboard.execute({ eventId: 'evt_naoexiste0000000', organizerId: 'usr_1' })).rejects.toThrow(
    EventNotFoundError,
  );
  expect(tickets.salesQueries).toEqual([]);
});

test('o rascunho excluído entre a conferência do dono e a contagem não é encontrado', async () => {
  const { getDashboard } = await setUp();

  await expect(getDashboard.execute({ eventId: event.id, organizerId: 'usr_1' })).rejects.toThrow(EventNotFoundError);
});

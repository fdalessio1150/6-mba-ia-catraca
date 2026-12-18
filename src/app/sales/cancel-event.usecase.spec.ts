import { describe, expect, test, vi } from 'vitest';
import { DraftCancellationError, EventNotFoundError } from '@/app/events/errors.js';
import { createDraft, type Event, publishEvent } from '@/app/events/event.js';
import { CancelEventUseCase } from '@/app/sales/cancel-event.usecase.js';
import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

const draft = createDraft(
  {
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 10000,
  },
  new Date(),
);
const published = publishEvent(draft, new Date());
const owner = { eventId: published.id, organizerId: 'usr_1' };

function ticket(id: string, status: TicketStatus, changed: Partial<Ticket> = {}): Ticket {
  return {
    id,
    eventId: published.id,
    code: 'K7Q2M9XA',
    status,
    priceCents: 10000,
    buyer: { email: 'ana@example.com' },
    checkedInAt: null,
    ...changed,
  };
}

async function setUp(event: Event, ...stored: Ticket[]) {
  const events = new EventInMemoryRepository();
  await events.save(event);
  const tickets = new TicketInMemoryRepository(new Map());
  tickets.saved.push(...stored);
  const unitOfWork = new InMemoryUnitOfWork();
  return { events, tickets, unitOfWork, cancelEvent: new CancelEventUseCase(events, tickets, unitOfWork) };
}

describe('o publicado (M3, M4, M5)', () => {
  test('confirmados, com e sem check-in, são estornados; pendentes, cancelados; recusados e os de outro evento ficam', async () => {
    const checkedInAt = new Date('2099-01-31T21:05:00-03:00');
    const { events, tickets, cancelEvent } = await setUp(
      published,
      ticket('tkt_1', 'confirmed'),
      ticket('tkt_2', 'confirmed', { checkedInAt }),
      ticket('tkt_3', 'pending'),
      ticket('tkt_4', 'declined'),
      ticket('tkt_5', 'confirmed', { eventId: 'evt_cccccccccccccccc' }),
    );

    const output = await cancelEvent.execute(owner);

    expect(output).toStrictEqual({ cancelled: true, refunded: 2, cancelledTickets: 1 });
    expect(events.saved).toEqual([{ ...published, status: 'cancelled' }]);
    expect(tickets.saved).toEqual([
      ticket('tkt_1', 'refunded'),
      ticket('tkt_2', 'refunded', { checkedInAt }),
      ticket('tkt_3', 'cancelled'),
      ticket('tkt_4', 'declined'),
      ticket('tkt_5', 'confirmed', { eventId: 'evt_cccccccccccccccc' }),
    ]);
  });

  test('sem ingressos, só o evento muda', async () => {
    const { events, cancelEvent } = await setUp(published);

    expect(await cancelEvent.execute(owner)).toStrictEqual({ cancelled: true, refunded: 0, cancelledTickets: 0 });
    expect(events.saved).toEqual([{ ...published, status: 'cancelled' }]);
  });

  test('o que já começou também se cancela', async () => {
    const started = { ...published, startsAt: new Date(Date.now() - 1000) };
    const { events, cancelEvent } = await setUp(started);

    expect(await cancelEvent.execute(owner)).toMatchObject({ cancelled: true });
    expect(events.saved).toEqual([{ ...started, status: 'cancelled' }]);
  });
});

test('o já cancelado não muda, nem os ingressos são consultados (M6)', async () => {
  const cancelled: Event = { ...published, status: 'cancelled' };
  const { events, tickets, cancelEvent } = await setUp(cancelled);
  const settle = vi.spyOn(tickets, 'settleCancelledEvent');

  expect(await cancelEvent.execute(owner)).toStrictEqual({ cancelled: false, refunded: 0, cancelledTickets: 0 });
  expect(events.saved).toEqual([cancelled]);
  expect(settle).not.toHaveBeenCalled();
});

test('o rascunho é recusado, e continua rascunho (M7)', async () => {
  const { events, cancelEvent } = await setUp(draft);

  await expect(cancelEvent.execute(owner)).rejects.toThrow(DraftCancellationError);
  expect(events.saved).toEqual([draft]);
});

describe('o evento do dono, travado', () => {
  test('de outro organizador, ou que não existe: não encontrado, e nada muda', async () => {
    const confirmed = ticket('tkt_1', 'confirmed');
    const { events, tickets, cancelEvent } = await setUp(published, confirmed);

    await expect(cancelEvent.execute({ ...owner, organizerId: 'usr_2' })).rejects.toThrow(EventNotFoundError);
    await expect(cancelEvent.execute({ ...owner, eventId: 'evt_naoexiste0000000' })).rejects.toThrow(EventNotFoundError);
    expect(events.saved).toEqual([published]);
    expect(tickets.saved).toEqual([confirmed]);
  });

  test('trava o evento, e não só o lê', async () => {
    const { events, cancelEvent } = await setUp(published);
    const lock = vi.spyOn(events, 'lockOwned');

    await cancelEvent.execute(owner);

    expect(lock).toHaveBeenCalledWith(published.id, 'usr_1');
  });

  test('repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação', async () => {
    const { unitOfWork, cancelEvent } = await setUp(published);
    const signal = new AbortController().signal;

    await cancelEvent.execute({ ...owner, signal });

    expect(unitOfWork.signals).toEqual([signal]);
  });
});

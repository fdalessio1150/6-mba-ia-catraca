import { describe, expect, test } from 'vitest';
import {
  EventCancelledError,
  EventNotFoundError,
  EventStartedError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import { createDraft, type Event, publishEvent } from '@/app/events/event.js';
import { CapacityBelowOccupiedError } from '@/app/sales/errors.js';
import { UpdateEventUseCase } from '@/app/sales/update-event.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { TicketInMemoryRepository } from '../../../tests/_shared/fakes/sales/ticket.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

const event = createDraft(
  {
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 1050,
  },
  new Date(),
);
const fields = {
  name: 'Jazz no Cais',
  startsAt: new Date('2099-02-01T20:30:00-03:00'),
  venue: 'Casa Nova',
  capacity: 80,
  priceCents: 15_000,
};

/** `occupied` are the seats taken in the event: the rule of the count is SQL, proved by the HTTP tests. */
async function setUp(saved: Event = event, occupied = 0) {
  const events = new EventInMemoryRepository();
  await events.save(saved);
  const tickets = new TicketInMemoryRepository(new Map(occupied === 0 ? [] : [[saved.id, occupied]]));
  return { events, tickets, updateEvent: new UpdateEventUseCase(events, tickets, new InMemoryUnitOfWork()) };
}

test('grava os campos novos no evento do dono; o status não muda', async () => {
  const { events, updateEvent } = await setUp();

  await updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...fields });

  expect(events.saved).toEqual([{ ...event, ...fields }]);
});

test('o evento de outro organizador é recusado como o que não existe, e nada muda', async () => {
  const { events, updateEvent } = await setUp();

  await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_2', ...fields })).rejects.toThrow(EventNotFoundError);
  await expect(updateEvent.execute({ id: 'evt_naoexiste0000000', organizerId: 'usr_1', ...fields })).rejects.toThrow(
    EventNotFoundError,
  );

  expect(events.saved).toEqual([event]);
});

test('com a data de início no passado, recusa e nada muda', async () => {
  const { events, updateEvent } = await setUp();
  const past = { ...fields, startsAt: new Date(Date.now() - 1000) };

  await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...past })).rejects.toThrow(StartInPastError);

  expect(events.saved).toEqual([event]);
});

describe('publicado, inclusive depois da leitura do formulário', () => {
  const published = publishEvent(event, new Date());
  const kept = { ...fields, startsAt: event.startsAt, venue: event.venue };

  test('grava nome, lotação e preço, com a mesma data e o mesmo local; continua publicado', async () => {
    const { events, updateEvent } = await setUp(published);

    await updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...kept });

    expect(events.saved).toEqual([{ ...published, ...kept }]);
  });

  test('com outra data ou outro local, recusa e nada muda', async () => {
    const { events, updateEvent } = await setUp(published);

    await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...fields })).rejects.toThrow(
      StartAndVenueLockedError,
    );

    expect(events.saved).toEqual([published]);
  });

  test('depois do início, recusa e nada muda', async () => {
    const started = { ...published, startsAt: new Date(Date.now() - 1000) };
    const { events, updateEvent } = await setUp(started);

    await expect(
      updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...kept, startsAt: started.startsAt }),
    ).rejects.toThrow(EventStartedError);

    expect(events.saved).toEqual([started]);
  });
});

test('cancelado, inclusive depois da leitura do formulário: recusa e nada muda', async () => {
  const cancelled = { ...event, status: 'cancelled' } as const;
  const { events, updateEvent } = await setUp(cancelled);

  await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...fields })).rejects.toThrow(
    EventCancelledError,
  );

  expect(events.saved).toEqual([cancelled]);
});

describe('com vagas ocupadas (R03, A14 da spec da F04)', () => {
  const published = publishEvent(event, new Date());
  const kept = { ...fields, startsAt: event.startsAt, venue: event.venue };

  test('lotação menor que as ocupadas: recusa, com o número das ocupadas, e nada muda', async () => {
    const { events, updateEvent } = await setUp(published, 2);

    const refused = updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...kept, capacity: 1 });

    await expect(refused).rejects.toThrow(CapacityBelowOccupiedError);
    await expect(refused).rejects.toMatchObject({ occupied: 2 });
    expect(events.saved).toEqual([published]);
  });

  test.each([2, 3])('lotação %i, igual ou maior que as 2 ocupadas: grava', async (capacity) => {
    const { events, updateEvent } = await setUp(published, 2);

    await updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...kept, capacity });

    expect(events.saved).toEqual([{ ...published, ...kept, capacity }]);
  });

  test('conta as vagas do evento travado, uma vez, e só depois de o evento ser do dono', async () => {
    const { tickets, updateEvent } = await setUp(published, 2);

    await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_2', ...kept, capacity: 1 })).rejects.toThrow(
      EventNotFoundError,
    );
    expect(tickets.queries).toEqual([]);

    await updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...kept, capacity: 2 });
    expect(tickets.queries).toEqual([[event.id]]);
  });

  test('as recusas do evento e dos campos vêm antes: outro local com lotação baixa é a recusa do local', async () => {
    const { events, updateEvent } = await setUp(published, 2);

    await expect(updateEvent.execute({ id: event.id, organizerId: 'usr_1', ...fields, capacity: 1 })).rejects.toThrow(
      StartAndVenueLockedError,
    );
    expect(events.saved).toEqual([published]);
  });
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const events = new EventInMemoryRepository();
  await events.save(event);
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;

  await new UpdateEventUseCase(
    events,
    new TicketInMemoryRepository(new Map()),
    unitOfWork,
  ).execute({
    id: event.id,
    organizerId: "usr_1",
    ...fields,
    signal,
  });

  expect(unitOfWork.signals).toEqual([signal]);
});

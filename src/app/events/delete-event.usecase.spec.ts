import { expect, test, vi } from 'vitest';
import { EventCancelledError, EventNotFoundError, PublishedEventDeletionError } from '@/app/events/errors.js';
import { createDraft, publishEvent } from '@/app/events/event.js';
import { DeleteEventUseCase } from '@/app/events/delete-event.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
import { InMemoryUnitOfWork } from '../../../tests/_shared/fakes/shared/unit-of-work.in-memory.js';

const data = {
  organizerId: 'usr_1',
  name: 'Jazz',
  startsAt: new Date('2099-01-31T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 50,
  priceCents: 1050,
};

async function setUp(event = createDraft(data, new Date())) {
  const events = new EventInMemoryRepository();
  const other = createDraft(data, new Date());
  await events.save(event);
  await events.save(other);
  return { event, other, events, deleteEvent: new DeleteEventUseCase(events, new InMemoryUnitOfWork()) };
}

test('o rascunho do dono é apagado, e só ele', async () => {
  const { event, other, events, deleteEvent } = await setUp();

  await deleteEvent.execute({ id: event.id, organizerId: 'usr_1' });

  expect(events.saved).toEqual([other]);
});

test('o evento de outro organizador é recusado como o que não existe, e nada muda', async () => {
  const { event, other, events, deleteEvent } = await setUp();

  await expect(deleteEvent.execute({ id: event.id, organizerId: 'usr_2' })).rejects.toThrow(EventNotFoundError);
  await expect(deleteEvent.execute({ id: 'evt_naoexiste0000000', organizerId: 'usr_1' })).rejects.toThrow(
    EventNotFoundError,
  );

  expect(events.saved).toEqual([event, other]);
});

test('o já excluído é recusado como o que não existe', async () => {
  const { event, deleteEvent } = await setUp();
  await deleteEvent.execute({ id: event.id, organizerId: 'usr_1' });

  await expect(deleteEvent.execute({ id: event.id, organizerId: 'usr_1' })).rejects.toThrow(EventNotFoundError);
});

test('o publicado é recusado, e nada muda', async () => {
  const published = publishEvent(createDraft(data, new Date()), new Date());
  const { other, events, deleteEvent } = await setUp(published);
  const remove = vi.spyOn(events, 'delete');

  await expect(deleteEvent.execute({ id: published.id, organizerId: 'usr_1' })).rejects.toThrow(
    PublishedEventDeletionError,
  );

  expect(remove).not.toHaveBeenCalled();
  expect(events.saved).toEqual([published, other]);
});

test('o cancelado é recusado, e nada muda', async () => {
  const cancelled = { ...createDraft(data, new Date()), status: 'cancelled' } as const;
  const { other, events, deleteEvent } = await setUp(cancelled);

  await expect(deleteEvent.execute({ id: cancelled.id, organizerId: 'usr_1' })).rejects.toThrow(EventCancelledError);

  expect(events.saved).toEqual([cancelled, other]);
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const events = new EventInMemoryRepository();
  const event = createDraft(data, new Date());
  await events.save(event);
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;

  await new DeleteEventUseCase(events, unitOfWork).execute({
    id: event.id,
    organizerId: "usr_1",
    signal,
  });

  expect(unitOfWork.signals).toEqual([signal]);
});

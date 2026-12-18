import { expect, test, vi } from 'vitest';
import { EventCancelledError, EventNotFoundError, StartInPastError } from '@/app/events/errors.js';
import { createDraft } from '@/app/events/event.js';
import { PublishEventUseCase } from '@/app/events/publish-event.usecase.js';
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
  await events.save(event);
  return { event, events, publishEvent: new PublishEventUseCase(events, new InMemoryUnitOfWork()) };
}

test('o rascunho do dono vira publicado, com os mesmos campos', async () => {
  const { event, events, publishEvent } = await setUp();

  await publishEvent.execute({ id: event.id, organizerId: 'usr_1' });

  expect(events.saved).toEqual([{ ...event, status: 'published' }]);
});

test('o evento de outro organizador é recusado como o que não existe, e nada muda', async () => {
  const { event, events, publishEvent } = await setUp();

  await expect(publishEvent.execute({ id: event.id, organizerId: 'usr_2' })).rejects.toThrow(EventNotFoundError);
  await expect(publishEvent.execute({ id: 'evt_naoexiste0000000', organizerId: 'usr_1' })).rejects.toThrow(
    EventNotFoundError,
  );

  expect(events.saved).toEqual([event]);
});

test('o rascunho cuja data já passou é recusado, e continua rascunho', async () => {
  const { event, events, publishEvent } = await setUp({ ...createDraft(data, new Date()), startsAt: new Date(Date.now() - 1000) });

  await expect(publishEvent.execute({ id: event.id, organizerId: 'usr_1' })).rejects.toThrow(StartInPastError);

  expect(events.saved).toEqual([event]);
});

test('o já publicado não muda nada, nem depois do início', async () => {
  const published = { ...createDraft(data, new Date()), status: 'published', startsAt: new Date(Date.now() - 1000) } as const;
  const { events, publishEvent } = await setUp(published);
  const update = vi.spyOn(events, 'update');

  await publishEvent.execute({ id: published.id, organizerId: 'usr_1' });

  expect(update).not.toHaveBeenCalled();
  expect(events.saved).toEqual([published]);
});

test('o cancelado é recusado, e continua cancelado', async () => {
  const cancelled = { ...createDraft(data, new Date()), status: 'cancelled' } as const;
  const { events, publishEvent } = await setUp(cancelled);

  await expect(publishEvent.execute({ id: cancelled.id, organizerId: 'usr_1' })).rejects.toThrow(EventCancelledError);

  expect(events.saved).toEqual([cancelled]);
});

test("repassa o sinal do pedido à Unit of Work, para o prazo desfazer a transação", async () => {
  const events = new EventInMemoryRepository();
  const event = createDraft(data, new Date());
  await events.save(event);
  const unitOfWork = new InMemoryUnitOfWork();
  const signal = new AbortController().signal;

  await new PublishEventUseCase(events, unitOfWork).execute({
    id: event.id,
    organizerId: "usr_1",
    signal,
  });

  expect(unitOfWork.signals).toEqual([signal]);
});

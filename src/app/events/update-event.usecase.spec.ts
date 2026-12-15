import { expect, test } from 'vitest';
import { EventNotFoundError, StartInPastError } from '@/app/events/errors.js';
import { createDraft } from '@/app/events/event.js';
import { UpdateEventUseCase } from '@/app/events/update-event.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';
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

async function setUp() {
  const events = new EventInMemoryRepository();
  await events.save(event);
  return { events, updateEvent: new UpdateEventUseCase(events, new InMemoryUnitOfWork()) };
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

import { describe, expect, test } from 'vitest';
import {
  EventNotFoundError,
  EventStartedError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import { createDraft, type Event, publishEvent } from '@/app/events/event.js';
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

async function setUp(saved: Event = event) {
  const events = new EventInMemoryRepository();
  await events.save(saved);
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

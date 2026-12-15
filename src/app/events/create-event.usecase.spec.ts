import { expect, test } from 'vitest';
import { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { StartInPastError } from '@/app/events/errors.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';

const input = {
  organizerId: 'usr_1',
  name: 'Jazz',
  startsAt: new Date('2099-01-31T21:00:00-03:00'),
  venue: 'Bar do Porto',
  capacity: 50,
  priceCents: 1050,
};

test('grava o evento em rascunho, do organizador que o criou, e devolve o id', async () => {
  const events = new EventInMemoryRepository();

  const { id } = await new CreateEventUseCase(events).execute(input);

  expect(events.saved).toEqual([{ ...input, id, status: 'draft' }]);
});

test('com a data de início no passado, recusa e não grava', async () => {
  const events = new EventInMemoryRepository();
  const past = { ...input, startsAt: new Date(Date.now() - 1000) };

  await expect(new CreateEventUseCase(events).execute(past)).rejects.toThrow(StartInPastError);

  expect(events.saved).toEqual([]);
});

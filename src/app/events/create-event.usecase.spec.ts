import { expect, test } from 'vitest';
import { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';

test('grava o evento em rascunho, do organizador que o criou, e devolve o id', async () => {
  const events = new EventInMemoryRepository();
  const input = {
    organizerId: 'usr_1',
    name: 'Jazz',
    startsAt: new Date('2099-01-31T21:00:00-03:00'),
    venue: 'Bar do Porto',
    capacity: 50,
    priceCents: 1050,
  };

  const { id } = await new CreateEventUseCase(events).execute(input);

  expect(events.saved).toEqual([{ ...input, id, status: 'draft' }]);
});

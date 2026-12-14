import { expect, test } from 'vitest';
import { EventNotFoundError } from '@/app/events/errors.js';
import { createDraft } from '@/app/events/event.js';
import { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { EventInMemoryRepository } from '../../../tests/_shared/fakes/events/event.in-memory.js';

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

async function getEvent(input: Readonly<{ id: string; organizerId: string }>) {
  const events = new EventInMemoryRepository();
  await events.save(event);
  return new GetEventUseCase(events).execute(input);
}

test('devolve o evento ao dono', async () => {
  expect(await getEvent({ id: event.id, organizerId: 'usr_1' })).toEqual({ event });
});

test('o de outro organizador é recusado como o que não existe', async () => {
  await expect(getEvent({ id: event.id, organizerId: 'usr_2' })).rejects.toThrow(EventNotFoundError);
  await expect(getEvent({ id: 'evt_naoexiste0000000', organizerId: 'usr_1' })).rejects.toThrow(EventNotFoundError);
});

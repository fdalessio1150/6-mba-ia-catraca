import { EventNotFoundError } from '@/app/events/errors.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { GetEventInput, GetEventOutput } from '@/app/events/get-event.dto.js';

export class GetEventUseCase {
  constructor(private readonly events: EventRepository) {}

  async execute({ id, organizerId }: GetEventInput): Promise<GetEventOutput> {
    const event = await this.events.findOwned(id, organizerId);
    if (event === undefined) {
      throw new EventNotFoundError();
    }
    return { event };
  }
}

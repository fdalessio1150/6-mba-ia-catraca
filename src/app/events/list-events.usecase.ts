import type { EventRepository } from '@/app/events/event.repository.js';
import type { ListEventsInput, ListEventsOutput } from '@/app/events/list-events.dto.js';

export class ListEventsUseCase {
  constructor(private readonly events: EventRepository) {}

  async execute({ organizerId }: ListEventsInput): Promise<ListEventsOutput> {
    return { events: await this.events.listOwned(organizerId) };
  }
}

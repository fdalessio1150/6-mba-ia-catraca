import type { CreateEventInput, CreateEventOutput } from '@/app/events/create-event.dto.js';
import { createDraft } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';

export class CreateEventUseCase {
  constructor(private readonly events: EventRepository) {}

  async execute(input: CreateEventInput): Promise<CreateEventOutput> {
    const event = createDraft(input, new Date());
    await this.events.save(event);
    return { id: event.id };
  }
}

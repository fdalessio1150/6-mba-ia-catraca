import type { Event } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';

export class EventInMemoryRepository implements EventRepository {
  readonly saved: Event[] = [];

  async save(event: Event): Promise<void> {
    this.saved.push(event);
  }

  async findOwned(id: string, organizerId: string): Promise<Event | undefined> {
    return this.saved.find((event) => event.id === id && event.organizerId === organizerId);
  }

  async listOwned(organizerId: string): Promise<readonly Event[]> {
    return this.saved.filter((event) => event.organizerId === organizerId).reverse();
  }
}

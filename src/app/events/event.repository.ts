import type { Event } from '@/app/events/event.js';

/** An event is only found together with its owner, so that no one forgets to check who it belongs to (R13). */
export interface EventRepository {
  /** A new event. */
  save(event: Event): Promise<void>;
  findOwned(id: string, organizerId: string): Promise<Event | undefined>;
  /** From the last created to the first. */
  listOwned(organizerId: string): Promise<readonly Event[]>;
}

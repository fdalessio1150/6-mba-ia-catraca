import type { Event } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';

export class EventInMemoryRepository implements EventRepository {
  readonly saved: Event[] = [];
  /** What `listOnSale` returns and what `lockOnSale` finds: the rule is SQL, proved by the HTTP tests. */
  readonly onSale: Event[] = [];
  /** The ids that `lockOnSale` was asked for. */
  readonly lockedOnSale: string[] = [];
  /** The ids that `lockForPayment` was asked for. */
  readonly lockedForPayment: string[] = [];

  async save(event: Event): Promise<void> {
    this.saved.push(event);
  }

  async findOwned(id: string, organizerId: string): Promise<Event | undefined> {
    return this.saved.find((event) => event.id === id && event.organizerId === organizerId);
  }

  /** Locks nothing: the lock is proved by the HTTP tests. */
  lockOwned(id: string, organizerId: string): Promise<Event | undefined> {
    return this.findOwned(id, organizerId);
  }

  async update(event: Event): Promise<void> {
    const index = this.saved.findIndex(({ id }) => id === event.id);
    if (index === -1) {
      throw new Error(`No event ${event.id} to update`);
    }
    this.saved[index] = event;
  }

  async delete(id: string): Promise<void> {
    const index = this.saved.findIndex((event) => event.id === id);
    if (index === -1) {
      throw new Error(`No event ${id} to delete`);
    }
    this.saved.splice(index, 1);
  }

  async listOwned(organizerId: string): Promise<readonly Event[]> {
    return this.saved.filter((event) => event.organizerId === organizerId).reverse();
  }

  async listOnSale(): Promise<readonly Event[]> {
    return this.onSale;
  }

  /** Locks nothing: the lock is proved by the HTTP tests. */
  async lockOnSale(id: string): Promise<Event | undefined> {
    this.lockedOnSale.push(id);
    return this.onSale.find((event) => event.id === id);
  }

  /** Locks nothing: the lock is proved by the HTTP tests. Finds the event whatever its owner or status. */
  async lockForPayment(id: string): Promise<Event | undefined> {
    this.lockedForPayment.push(id);
    return [...this.saved, ...this.onSale].find((event) => event.id === id);
  }

  /** The ids that `findOnSale` was asked for. */
  readonly foundOnSale: string[] = [];

  async findOnSale(id: string): Promise<Event | undefined> {
    this.foundOnSale.push(id);
    return this.onSale.find((event) => event.id === id);
  }
}

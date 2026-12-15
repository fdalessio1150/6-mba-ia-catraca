import type { Event } from '@/app/events/event.js';

/** An event is only found together with its owner, so that no one forgets to check who it belongs to (R13). */
export interface EventRepository {
  /** A new event. */
  save(event: Event): Promise<void>;
  findOwned(id: string, organizerId: string): Promise<Event | undefined>;
  /** As `findOwned`, holding the event until the open transaction ends: of each event, one operation decides at a time. */
  lockOwned(id: string, organizerId: string): Promise<Event | undefined>;
  /** An event that exists, with every field and the status of `event`. */
  update(event: Event): Promise<void>;
  /** An event that exists. */
  delete(id: string): Promise<void>;
  /** From the last created to the first. */
  listOwned(organizerId: string): Promise<readonly Event[]>;
  /**
   * The events on sale (R02): published and not started, by the clock of the database, in the same query. The only place
   * of the rule. From the nearest start to the farthest, then by id.
   */
  listOnSale(): Promise<readonly Event[]>;
  /**
   * As `listOnSale` for one event, holding it until the open transaction ends: the purchase is the one that decides on
   * it. An event that is not on sale, or does not exist, is `undefined`.
   */
  lockOnSale(id: string): Promise<Event | undefined>;
  /**
   * The event by its id alone, whoever owns it and whatever its status, held until the open transaction ends. For the
   * worker that applies the answer of the gateway, which must run even for an event that already started.
   */
  lockForPayment(id: string): Promise<Event | undefined>;
  /** As `lockOnSale`, without the lock: for the page of the event, which only informs. */
  findOnSale(id: string): Promise<Event | undefined>;
}

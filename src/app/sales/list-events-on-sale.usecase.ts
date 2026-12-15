import type { EventRepository } from '@/app/events/event.repository.js';
import type { ListEventsOnSaleOutput } from '@/app/sales/list-events-on-sale.dto.js';
import { availableSeats } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class ListEventsOnSaleUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
  ) {}

  /** Without the lock: the list only informs, and the purchase counts again with the event locked. */
  async execute(): Promise<ListEventsOnSaleOutput> {
    const events = await this.events.listOnSale();
    if (events.length === 0) {
      return { events: [] };
    }
    const occupied = await this.tickets.occupiedSeats(events.map(({ id }) => id));
    return {
      events: events.map((event) => ({
        event,
        availableSeats: availableSeats(event.capacity, occupied.get(event.id) ?? 0),
      })),
    };
  }
}

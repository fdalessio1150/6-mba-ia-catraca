import { eventId as eventIdFormat } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import { EventNotAvailableError } from '@/app/sales/errors.js';
import type { GetEventOnSaleInput, GetEventOnSaleOutput } from '@/app/sales/get-event-on-sale.dto.js';
import { availableSeats } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class GetEventOnSaleUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
  ) {}

  /** Without the lock: the page only informs, and the purchase counts again with the event locked (A16 of the spec of F05). */
  async execute({ eventId }: GetEventOnSaleInput): Promise<GetEventOnSaleOutput> {
    if (!eventIdFormat.safeParse(eventId).success) {
      // Another text is the id of no event, and may have what the database refuses.
      throw new EventNotAvailableError();
    }
    const event = await this.events.findOnSale(eventId);
    if (event === undefined) {
      throw new EventNotAvailableError();
    }
    const occupied = (await this.tickets.occupiedSeats([event.id])).get(event.id) ?? 0;
    return { event, availableSeats: availableSeats(event.capacity, occupied) };
  }
}

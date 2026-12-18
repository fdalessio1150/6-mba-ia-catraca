import { EventNotFoundError } from '@/app/events/errors.js';
import { cancelEvent } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { CancelEventInput, CancelEventOutput } from '@/app/sales/cancel-event.dto.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/**
 * Cancels the event and settles its tickets in the same transaction (R11). With the event locked, a purchase is either
 * already there to be settled, or waits and finds the event cancelled (A12 of the spec of F07). Cancelling again
 * changes nothing.
 */
export class CancelEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ eventId, organizerId, signal }: CancelEventInput): Promise<CancelEventOutput> {
    return this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(eventId, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      const cancelledEvent = cancelEvent(event);
      if (cancelledEvent === undefined) {
        return { cancelled: false, refunded: 0, cancelledTickets: 0 };
      }
      await this.events.update(cancelledEvent);
      const { refunded, cancelled } = await this.tickets.settleCancelledEvent(event.id);
      return { cancelled: true, refunded, cancelledTickets: cancelled };
    }, { signal });
  }
}

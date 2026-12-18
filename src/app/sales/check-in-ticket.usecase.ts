import { EventNotFoundError } from '@/app/events/errors.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import { checkInOutcome, ticketCode } from '@/app/sales/check-in.js';
import type { CheckInTicketInput, CheckInTicketOutput } from '@/app/sales/check-in-ticket.dto.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/**
 * The check-in at the door (R10). The outcomes are answers, not errors: only the event that is not the organizer's (R13)
 * and the contention for its lock are refused. With the event locked, two sendings of the same code wait for each other,
 * and the second sees the check-in of the first (PRD A24).
 */
export class CheckInTicketUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ eventId, organizerId, code, signal }: CheckInTicketInput): Promise<CheckInTicketOutput> {
    return this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(eventId, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      // A code out of the format belongs to no ticket, and does not reach the database (A7 of the spec of F06).
      const parsed = ticketCode.safeParse(code);
      if (!parsed.success) {
        return { outcome: 'invalid' };
      }
      const ticket = await this.tickets.findInEvent(event.id, parsed.data);
      const outcome = checkInOutcome(ticket, event);
      if (ticket === undefined) {
        return { outcome };
      }
      // After the lock, so that the wait for it does not leave the time old.
      if (outcome === 'allowed' && !(await this.tickets.markCheckedIn(ticket.id, new Date()))) {
        // It was read with the event locked: a row that does not change is a bug to show (A20 of the architecture).
        throw new Error(`The check-in of the ticket ${ticket.id} changed no row`);
      }
      return { outcome, ticketId: ticket.id };
    }, { signal });
  }
}

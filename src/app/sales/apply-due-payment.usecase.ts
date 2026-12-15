import type { EventRepository } from '@/app/events/event.repository.js';
import type { ApplyDuePaymentInput, ApplyDuePaymentOutput } from '@/app/sales/apply-due-payment.dto.js';
import type { ChargeRepository } from '@/app/sales/charge.repository.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/** The answer of the gateway, applied to one charge at a time (D5): the worker calls it until there is nothing to do. */
export class ApplyDuePaymentUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
    private readonly charges: ChargeRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ taken }: ApplyDuePaymentInput): Promise<ApplyDuePaymentOutput> {
    return this.unitOfWork.run(async () => {
      const charge = await this.charges.lockNextDue(taken);
      if (charge === undefined) {
        return { result: 'nothing-to-do' };
      }
      // Whatever happens next, this sweep does not take it again: if the transaction is undone, the next sweep does.
      taken.add(charge.ticketId);
      const ticket = await this.tickets.findById(charge.ticketId);
      if (ticket === undefined) {
        // The charge has a foreign key to the ticket: a bug, not a case.
        throw new Error(`The charge of ${charge.ticketId} has no ticket`);
      }
      // The charge first, then the event (D4): the order that the other operations follow too.
      if ((await this.events.lockForPayment(ticket.eventId)) === undefined) {
        throw new Error(`The ticket ${ticket.id} has no event ${ticket.eventId}`);
      }
      const status = charge.approved ? 'confirmed' : 'declined';
      const moved = await this.tickets.changeStatus(ticket.id, 'pending', status);
      await this.charges.markProcessed(ticket.id);
      // A declined ticket stops counting as taken, so its seat is back with nothing else to do (R05, R08).
      return moved ? { result: 'applied', ticketId: ticket.id, status } : { result: 'ignored', ticketId: ticket.id };
    });
  }
}

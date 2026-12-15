import { eventId as eventIdFormat } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import type { ChargeRepository } from '@/app/sales/charge.repository.js';
import type { PaymentGateway } from '@/app/sales/payment.gateway.js';
import type { PurchaseTicketInput, PurchaseTicketOutput } from '@/app/sales/purchase-ticket.dto.js';
import { availableSeats, createPendingTicket } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/** R06 and R07: the seat and the ticket are decided together, with the event locked. */
export class PurchaseTicketUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
    private readonly charges: ChargeRepository,
    private readonly gateway: PaymentGateway,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ eventId, cardNumber, buyer, signal }: PurchaseTicketInput): Promise<PurchaseTicketOutput> {
    if (!eventIdFormat.safeParse(eventId).success) {
      // Another text is the id of no event, and may have what the database refuses.
      throw new EventNotAvailableError();
    }
    return this.unitOfWork.run(async () => {
      const event = await this.events.lockOnSale(eventId);
      if (event === undefined) {
        throw new EventNotAvailableError();
      }
      // After the lock: whoever was in the line counts the purchase that came before.
      const occupied = (await this.tickets.occupiedSeats([event.id])).get(event.id) ?? 0;
      if (availableSeats(event.capacity, occupied) === 0) {
        throw new SoldOutError();
      }
      const ticket = createPendingTicket(event, buyer);
      const { approved, respondAt } = this.gateway.decide(cardNumber, new Date());
      await this.tickets.save(ticket);
      await this.charges.save({ ticketId: ticket.id, approved, respondAt });
      return { ticketId: ticket.id, code: ticket.code, status: ticket.status };
    }, { signal });
  }
}

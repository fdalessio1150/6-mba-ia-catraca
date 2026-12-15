import { TicketNotFoundError } from '@/app/sales/errors.js';
import type { GetTicketInput, GetTicketOutput } from '@/app/sales/get-ticket.dto.js';
import { ticketId as ticketIdFormat } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class GetTicketUseCase {
  constructor(private readonly tickets: TicketRepository) {}

  /** A ticket of any channel and of any buyer: whoever has the id sees it. */
  async execute({ ticketId }: GetTicketInput): Promise<GetTicketOutput> {
    if (!ticketIdFormat.safeParse(ticketId).success) {
      throw new TicketNotFoundError();
    }
    const ticket = await this.tickets.findById(ticketId);
    if (ticket === undefined) {
      throw new TicketNotFoundError();
    }
    return {
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status,
      checkedIn: ticket.checkedInAt !== null,
    };
  }
}

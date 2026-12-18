import type { ListMyTicketsInput, ListMyTicketsOutput } from '@/app/sales/list-my-tickets.dto.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class ListMyTicketsUseCase {
  constructor(private readonly tickets: TicketRepository) {}

  /** Only the tickets of the account (CX-03), each with its event; the order is the one of the repository. */
  async execute({ accountId }: ListMyTicketsInput): Promise<ListMyTicketsOutput> {
    return { tickets: await this.tickets.listByAccount(accountId) };
  }
}

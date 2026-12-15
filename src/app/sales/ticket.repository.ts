import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';

export interface TicketRepository {
  /**
   * The seats taken in each of the events: the pending and confirmed tickets (R05), the only place that counts them.
   * An event with none is not in the answer. With the event locked, the count is the one that decides.
   */
  occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>>;
  /** A new ticket. The code is unique in the whole system (R09). */
  save(ticket: Ticket): Promise<void>;
  /** The ticket with this id, whatever its status, event or buyer. */
  findById(id: string): Promise<Ticket | undefined>;
  /**
   * Moves the ticket from `from` to `to`, only if it is still in `from`. Tells whether it moved: `false` is a ticket that
   * had already left `from` (A20 of the architecture).
   */
  changeStatus(id: string, from: TicketStatus, to: TicketStatus): Promise<boolean>;
}

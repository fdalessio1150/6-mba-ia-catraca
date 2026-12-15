import type { Ticket } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class TicketInMemoryRepository implements TicketRepository {
  /** The `eventIds` of each call to `occupiedSeats`. */
  readonly queries: (readonly string[])[] = [];
  readonly saved: Ticket[] = [];

  /** `occupied` is what the test configures: the rule of the seats is SQL, proved by the HTTP tests. */
  constructor(private readonly occupied: ReadonlyMap<string, number>) {}

  async occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    this.queries.push(eventIds);
    return this.occupied;
  }

  async save(ticket: Ticket): Promise<void> {
    this.saved.push(ticket);
  }
}

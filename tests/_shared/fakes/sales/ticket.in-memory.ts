import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class TicketInMemoryRepository implements TicketRepository {
  /** The `eventIds` of each call to `occupiedSeats`. */
  readonly queries: (readonly string[])[] = [];
  readonly saved: Ticket[] = [];
  /** The ids asked of `findById`. */
  readonly lookups: string[] = [];

  /** `occupied` is what the test configures: the rule of the seats is SQL, proved by the HTTP tests. */
  constructor(private readonly occupied: ReadonlyMap<string, number>) {}

  async occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    this.queries.push(eventIds);
    return this.occupied;
  }

  async save(ticket: Ticket): Promise<void> {
    this.saved.push(ticket);
  }

  async findById(id: string): Promise<Ticket | undefined> {
    this.lookups.push(id);
    return this.saved.find((ticket) => ticket.id === id);
  }

  async changeStatus(id: string, from: TicketStatus, to: TicketStatus): Promise<boolean> {
    const index = this.saved.findIndex((ticket) => ticket.id === id && ticket.status === from);
    const ticket = this.saved[index];
    if (ticket === undefined) {
      return false;
    }
    this.saved[index] = { ...ticket, status: to };
    return true;
  }
}

import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';
import type { EventSales, TicketOfAccount, TicketRepository } from '@/app/sales/ticket.repository.js';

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

  /** The `[eventId, code]` asked of `findInEvent`. */
  readonly inEventLookups: (readonly [string, string])[] = [];

  async findInEvent(eventId: string, code: string): Promise<Ticket | undefined> {
    this.inEventLookups.push([eventId, code]);
    return this.saved.find((ticket) => ticket.eventId === eventId && ticket.code === code);
  }

  /** The same condition as the SQL: confirmed and without a check-in. */
  async markCheckedIn(id: string, at: Date): Promise<boolean> {
    const index = this.saved.findIndex(
      (ticket) => ticket.id === id && ticket.status === 'confirmed' && ticket.checkedInAt === null,
    );
    const ticket = this.saved[index];
    if (ticket === undefined) {
      return false;
    }
    this.saved[index] = { ...ticket, checkedInAt: at };
    return true;
  }

  /** The same conditions as the SQL: only the tickets of the event, each by the status it is in. */
  async settleCancelledEvent(eventId: string): Promise<Readonly<{ refunded: number; cancelled: number }>> {
    const move = (from: TicketStatus, to: TicketStatus): number => {
      const moved = [...this.saved.entries()].filter(
        ([, ticket]) => ticket.eventId === eventId && ticket.status === from,
      );
      for (const [index, ticket] of moved) {
        this.saved[index] = { ...ticket, status: to };
      }
      return moved.length;
    };
    return { refunded: move('confirmed', 'refunded'), cancelled: move('pending', 'cancelled') };
  }

  /** What `listByAccount` finds, in the order of the test: the order and the join are SQL, proved by the HTTP tests. */
  readonly ofAccounts: TicketOfAccount[] = [];
  /** The accounts asked of `listByAccount`. */
  readonly listedAccounts: string[] = [];

  async listByAccount(accountId: string): Promise<readonly TicketOfAccount[]> {
    this.listedAccounts.push(accountId);
    return this.ofAccounts.filter(({ ticket }) => 'accountId' in ticket.buyer && ticket.buyer.accountId === accountId);
  }

  /** What `salesOf` answers for each event: the counts are SQL, proved by the HTTP tests. */
  readonly sales = new Map<string, EventSales>();
  /** The events asked of `salesOf`. */
  readonly salesQueries: string[] = [];

  async salesOf(eventId: string): Promise<EventSales | undefined> {
    this.salesQueries.push(eventId);
    return this.sales.get(eventId);
  }
}

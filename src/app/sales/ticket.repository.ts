import type { Event } from '@/app/events/event.js';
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
  /**
   * The ticket with this code in this event, whatever its status; `undefined` if the code does not exist or belongs to
   * another event, which the check-in does not tell apart (R10).
   */
  findInEvent(eventId: string, code: string): Promise<Ticket | undefined>;
  /**
   * Marks the check-in at `at`, only if the ticket is confirmed and has none yet. Tells whether it changed (A20 of the
   * architecture).
   */
  markCheckedIn(id: string, at: Date): Promise<boolean>;
  /**
   * The effect of cancelling the event on its tickets (R11): the confirmed ones become refunded and the pending ones,
   * cancelled; the declined ones stay. Tells how many of each changed.
   */
  settleCancelledEvent(eventId: string): Promise<Readonly<{ refunded: number; cancelled: number }>>;
  /**
   * The tickets bought by the account, whatever their status: the most recent first, and then by id (A12 of the spec of
   * F05). Not the ones of the API with the same e-mail, which belong to no account (A14).
   */
  listByAccount(accountId: string): Promise<readonly TicketOfAccount[]>;
  /**
   * The counts of the tickets of the event (R12), all of the same moment as its capacity and status, without locking it;
   * `undefined` if the event does not exist.
   */
  salesOf(eventId: string): Promise<EventSales | undefined>;
}

export type EventSales = Readonly<{
  event: Pick<Event, 'capacity' | 'status'>;
  /** The seats taken, by the same rule as `occupiedSeats`. */
  occupied: number;
  confirmed: number;
  pending: number;
  /** Only of the confirmed ones: a refunded ticket that went in no longer counts. */
  checkedIn: number;
  /** What each confirmed ticket cost when it was bought. */
  revenueCents: number;
  refunded: number;
}>;

/** A ticket with what "Meus ingressos" shows of its event, read together with it. */
export type TicketOfAccount = Readonly<{
  ticket: Ticket;
  event: Pick<Event, 'id' | 'name' | 'startsAt' | 'status'>;
}>;

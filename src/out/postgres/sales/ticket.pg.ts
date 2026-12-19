import type { EventStatus } from '@/app/events/event.js';
import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';
import type { EventSales, TicketOfAccount, TicketRepository } from '@/app/sales/ticket.repository.js';
import type { Db } from '@/out/postgres/transaction-context.js';

/** R05: the tickets that hold a seat, of `tickets t`. The only place of the rule. */
const holdsSeat = "t.status in ('pending', 'confirmed')";

export class TicketPgRepository implements TicketRepository {
  constructor(private readonly db: Db) {}

  async occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const { rows } = await this.db.query<{ event_id: string; occupied: string }>(
      `select t.event_id, count(*) as occupied
         from tickets t
        where t.event_id = any($1) and ${holdsSeat}
        group by t.event_id`,
      [eventIds],
    );
    // `count` is a bigint, which `pg` hands over as text.
    return new Map(rows.map((row) => [row.event_id, Number(row.occupied)]));
  }

  async save(ticket: Ticket): Promise<void> {
    await this.db.query(
      `insert into tickets (id, event_id, code, status, price_cents, buyer_email, account_id)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        ticket.id,
        ticket.eventId,
        ticket.code,
        ticket.status,
        ticket.priceCents,
        'email' in ticket.buyer ? ticket.buyer.email : null,
        'accountId' in ticket.buyer ? ticket.buyer.accountId : null,
      ],
    );
  }

  async findById(id: string): Promise<Ticket | undefined> {
    const { rows } = await this.db.query<TicketRow>(
      `select id, event_id, code, status, price_cents, buyer_email, account_id, checked_in_at
         from tickets where id = $1`,
      [id],
    );
    const [row] = rows;
    return row === undefined ? undefined : toTicket(row);
  }

  async changeStatus(id: string, from: TicketStatus, to: TicketStatus): Promise<boolean> {
    const { rowCount } = await this.db.query('update tickets set status = $3 where id = $1 and status = $2', [
      id,
      from,
      to,
    ]);
    return rowCount === 1;
  }

  async findInEvent(eventId: string, code: string): Promise<Ticket | undefined> {
    // By the unique index of the code; the event only tells another event's ticket from this one's.
    const { rows } = await this.db.query<TicketRow>(
      `select id, event_id, code, status, price_cents, buyer_email, account_id, checked_in_at
         from tickets where code = $1 and event_id = $2`,
      [code, eventId],
    );
    const [row] = rows;
    return row === undefined ? undefined : toTicket(row);
  }

  async markCheckedIn(id: string, at: Date): Promise<boolean> {
    const { rowCount } = await this.db.query(
      `update tickets set checked_in_at = $2
        where id = $1 and checked_in_at is null and status = 'confirmed'`,
      [id, at],
    );
    return rowCount === 1;
  }

  async settleCancelledEvent(eventId: string): Promise<Readonly<{ refunded: number; cancelled: number }>> {
    const refunded = await this.db.query(
      "update tickets set status = 'refunded' where event_id = $1 and status = 'confirmed'",
      [eventId],
    );
    const cancelled = await this.db.query(
      "update tickets set status = 'cancelled' where event_id = $1 and status = 'pending'",
      [eventId],
    );
    return { refunded: refunded.rowCount ?? 0, cancelled: cancelled.rowCount ?? 0 };
  }

  /** The index on `(account_id, created_at)` finds them; the join only reads the fields of the event (A12 of the spec of F05). */
  async listByAccount(accountId: string): Promise<readonly TicketOfAccount[]> {
    const { rows } = await this.db.query<
      TicketRow & Readonly<{ event_name: string; event_starts_at: Date; event_status: EventStatus }>
    >(
      `select t.id, t.event_id, t.code, t.status, t.price_cents, t.buyer_email, t.account_id, t.checked_in_at,
              e.name as event_name, e.starts_at as event_starts_at, e.status as event_status
         from tickets t
         join events e on e.id = t.event_id
        where t.account_id = $1
        order by t.created_at desc, t.id`,
      [accountId],
    );
    return rows.map((row) => ({
      ticket: toTicket(row),
      event: { id: row.event_id, name: row.event_name, startsAt: row.event_starts_at, status: row.event_status },
    }));
  }

  /** One query, which sees a single moment. An event without tickets is one row of the join, with no status to count. */
  async salesOf(eventId: string): Promise<EventSales | undefined> {
    const { rows } = await this.db.query<EventSalesRow>(
      `select e.capacity, e.status,
              count(*) filter (where ${holdsSeat}) as occupied,
              count(*) filter (where t.status = 'confirmed') as confirmed,
              count(*) filter (where t.status = 'pending') as pending,
              count(*) filter (where t.status = 'confirmed' and t.checked_in_at is not null) as checked_in,
              coalesce(sum(t.price_cents) filter (where t.status = 'confirmed'), 0) as revenue_cents,
              count(*) filter (where t.status = 'refunded') as refunded
         from events e
         left join tickets t on t.event_id = e.id
        where e.id = $1
        group by e.id`,
      [eventId],
    );
    const [row] = rows;
    return row === undefined ? undefined : toEventSales(row);
  }
}

/** `count` and `sum` are bigint, which `pg` hands over as text. */
type EventSalesRow = Readonly<{
  capacity: number;
  status: EventStatus;
  occupied: string;
  confirmed: string;
  pending: string;
  checked_in: string;
  revenue_cents: string;
  refunded: string;
}>;

/** The limits of the capacity and of the price (R01) keep the revenue far below what a `number` holds exactly. */
function toEventSales(row: EventSalesRow): EventSales {
  return {
    event: { capacity: row.capacity, status: row.status },
    occupied: Number(row.occupied),
    confirmed: Number(row.confirmed),
    pending: Number(row.pending),
    checkedIn: Number(row.checked_in),
    revenueCents: Number(row.revenue_cents),
    refunded: Number(row.refunded),
  };
}

type TicketRow = Readonly<{
  id: string;
  event_id: string;
  code: string;
  status: TicketStatus;
  price_cents: number;
  buyer_email: string | null;
  account_id: string | null;
  checked_in_at: Date | null;
}>;

function toTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    eventId: row.event_id,
    code: row.code,
    status: row.status,
    priceCents: row.price_cents,
    // The `check` of the table: exactly one of the two is filled.
    buyer: row.buyer_email === null ? { accountId: row.account_id ?? '' } : { email: row.buyer_email },
    checkedInAt: row.checked_in_at,
  };
}

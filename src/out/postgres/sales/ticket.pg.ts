import type { Ticket, TicketStatus } from '@/app/sales/ticket.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class TicketPgRepository implements TicketRepository {
  constructor(private readonly db: Db) {}

  async occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const { rows } = await this.db.query<{ event_id: string; occupied: string }>(
      `select event_id, count(*) as occupied
         from tickets
        where event_id = any($1) and status in ('pending', 'confirmed')
        group by event_id`,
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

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
}

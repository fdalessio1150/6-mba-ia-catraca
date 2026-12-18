import type { Event } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { EventRow } from '@/out/postgres/events/event.row.js';
import type { Db } from '@/out/postgres/transaction-context.js';

const columns = 'id, organizer_id, name, venue, starts_at, capacity, price_cents, status';

/** R02, once: what lists the events on sale and, with the lock, the one that is bought. */
const onSale = "status = 'published' and starts_at > now()";

export class EventPgRepository implements EventRepository {
  constructor(private readonly db: Db) {}

  async save(event: Event): Promise<void> {
    await this.db.query(`insert into events (${columns}) values ($1, $2, $3, $4, $5, $6, $7, $8)`, [
      event.id,
      event.organizerId,
      event.name,
      event.venue,
      event.startsAt,
      event.capacity,
      event.priceCents,
      event.status,
    ]);
  }

  async findOwned(id: string, organizerId: string): Promise<Event | undefined> {
    const { rows } = await this.db.query<EventRow>(
      `select ${columns} from events where id = $1 and organizer_id = $2`,
      [id, organizerId],
    );
    return rows.map(toEvent)[0];
  }

  async lockOwned(id: string, organizerId: string): Promise<Event | undefined> {
    const { rows } = await this.db.query<EventRow>(
      `select ${columns} from events where id = $1 and organizer_id = $2 for update`,
      [id, organizerId],
    );
    return rows.map(toEvent)[0];
  }

  async update(event: Event): Promise<void> {
    const { rowCount } = await this.db.query(
      `update events
          set name = $2, venue = $3, starts_at = $4, capacity = $5, price_cents = $6, status = $7
        where id = $1`,
      [event.id, event.name, event.venue, event.startsAt, event.capacity, event.priceCents, event.status],
    );
    if (rowCount !== 1) {
      // The event was read with the lock held, so it cannot have disappeared: a bug, not a refusal.
      throw new Error(`No event ${event.id} to update`);
    }
  }

  async delete(id: string): Promise<void> {
    const { rowCount } = await this.db.query('delete from events where id = $1', [id]);
    if (rowCount !== 1) {
      // As in `update`: read with the lock held, it cannot have disappeared.
      throw new Error(`No event ${id} to delete`);
    }
  }

  async listOwned(organizerId: string): Promise<readonly Event[]> {
    const { rows } = await this.db.query<EventRow>(
      `select ${columns} from events where organizer_id = $1 order by created_at desc, id`,
      [organizerId],
    );
    return rows.map(toEvent);
  }

  async lockOnSale(id: string): Promise<Event | undefined> {
    const { rows } = await this.db.query<EventRow>(
      `select ${columns} from events where id = $1 and ${onSale} for update`,
      [id],
    );
    return rows.map(toEvent)[0];
  }

  async lockForPayment(id: string): Promise<Event | undefined> {
    const { rows } = await this.db.query<EventRow>(`select ${columns} from events where id = $1 for update`, [id]);
    return rows.map(toEvent)[0];
  }

  async listOnSale(): Promise<readonly Event[]> {
    // "C": the order of the ids is the same in any database, whatever its locale.
    const { rows } = await this.db.query<EventRow>(
      `select ${columns} from events where ${onSale} order by starts_at, id collate "C"`,
    );
    return rows.map(toEvent);
  }

  async findOnSale(id: string): Promise<Event | undefined> {
    const { rows } = await this.db.query<EventRow>(`select ${columns} from events where id = $1 and ${onSale}`, [id]);
    return rows.map(toEvent)[0];
  }
}

/** Without the rules of event.ts: an event whose date has passed must still load. */
function toEvent(row: EventRow): Event {
  return {
    id: row.id,
    organizerId: row.organizer_id,
    name: row.name,
    startsAt: row.starts_at,
    venue: row.venue,
    capacity: row.capacity,
    priceCents: row.price_cents,
    status: row.status,
  };
}

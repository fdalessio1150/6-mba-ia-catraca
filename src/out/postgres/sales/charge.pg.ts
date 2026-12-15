import type { Charge, ChargeRepository } from '@/app/sales/charge.repository.js';
import type { Db } from '@/out/postgres/transaction-context.js';

export class ChargePgRepository implements ChargeRepository {
  constructor(private readonly db: Db) {}

  async save(charge: Charge): Promise<void> {
    await this.db.query('insert into charges (ticket_id, approved, respond_at) values ($1, $2, $3)', [
      charge.ticketId,
      charge.approved,
      charge.respondAt,
    ]);
  }

  async lockNextDue(excluded: ReadonlySet<string>): Promise<Charge | undefined> {
    // `now()` is the clock of the database, as in the rule "on sale". `skip locked`: a charge that another worker holds
    // is not waited for, and the partial index is what makes the sweep cheap.
    const { rows } = await this.db.query<{ ticket_id: string; approved: boolean; respond_at: Date }>(
      `select ticket_id, approved, respond_at
         from charges
        where processed_at is null and respond_at <= now() and ticket_id <> all($1)
        order by respond_at, ticket_id
        limit 1
          for update skip locked`,
      [[...excluded]],
    );
    const [row] = rows;
    return row === undefined ? undefined : { ticketId: row.ticket_id, approved: row.approved, respondAt: row.respond_at };
  }

  async markProcessed(ticketId: string): Promise<void> {
    const { rowCount } = await this.db.query(
      'update charges set processed_at = now() where ticket_id = $1 and processed_at is null',
      [ticketId],
    );
    if (rowCount !== 1) {
      // Read with the lock held, so it cannot have been processed by someone else: a bug, not a refusal.
      throw new Error(`No charge of ${ticketId} to mark as processed`);
    }
  }
}

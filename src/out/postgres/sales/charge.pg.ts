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
}

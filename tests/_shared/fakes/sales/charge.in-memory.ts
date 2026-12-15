import type { Charge, ChargeRepository } from '@/app/sales/charge.repository.js';

export class ChargeInMemoryRepository implements ChargeRepository {
  readonly saved: Charge[] = [];
  /** What `lockNextDue` hands over, in this order: the rule of "due" is SQL, proved by the HTTP tests. */
  readonly due: Charge[] = [];
  /** The tickets whose charge was marked as processed. */
  readonly processed: string[] = [];

  async save(charge: Charge): Promise<void> {
    this.saved.push(charge);
  }

  /** Locks nothing: the lock is proved by the tests of the database. */
  async lockNextDue(excluded: ReadonlySet<string>): Promise<Charge | undefined> {
    return this.due.find(({ ticketId }) => !excluded.has(ticketId) && !this.processed.includes(ticketId));
  }

  async markProcessed(ticketId: string): Promise<void> {
    this.processed.push(ticketId);
  }
}

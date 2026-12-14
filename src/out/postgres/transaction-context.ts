import type { Pool, QueryResult, QueryResultRow } from 'pg';

const rowLock = /\bfor\s+update\b/i;

/** The only holder of the pool: every adapter receives the `Db`, never the pool. */
export class Db {
  constructor(private readonly pool: Pool) {}

  async query<Row extends QueryResultRow>(sql: string, values: readonly unknown[] = []): Promise<QueryResult<Row>> {
    if (rowLock.test(sql)) {
      // Outside a transaction the lock is released as soon as the query ends, protecting nothing.
      throw new Error('FOR UPDATE requires an open transaction');
    }
    return this.pool.query<Row>(sql, [...values]);
  }
}

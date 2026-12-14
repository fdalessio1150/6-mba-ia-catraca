import { AsyncLocalStorage } from 'node:async_hooks';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

const rowLock = /\bfor\s+update\b/i;

/** The only holder of the pool: every adapter receives the `Db`, never the pool. */
export class Db {
  /** The connection of the open transaction: a query sent through another would be outside it. */
  readonly #transaction = new AsyncLocalStorage<PoolClient>();

  constructor(private readonly pool: Pool) {}

  async query<Row extends QueryResultRow>(sql: string, values: readonly unknown[] = []): Promise<QueryResult<Row>> {
    const client = this.#transaction.getStore();
    if (client === undefined && rowLock.test(sql)) {
      // Outside a transaction the lock is released as soon as the query ends, protecting nothing.
      throw new Error('FOR UPDATE requires an open transaction');
    }
    return (client ?? this.pool).query<Row>(sql, [...values]);
  }

  /** Every `query` called inside `work` is part of it. If `work` fails, everything is undone. */
  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.#transaction.getStore() !== undefined) {
      throw new Error('A transaction is already open');
    }
    const client = await this.pool.connect();
    // A connection lost between two queries also fails the next one; without a listener, this event
    // would end the process first.
    client.on('error', ignore);
    let broken = false;
    try {
      await client.query('begin');
      const result = await this.#transaction.run(client, work);
      const { command } = await client.query('commit');
      if (command === 'ROLLBACK') {
        // PostgreSQL answers so, without an error, when `work` swallowed the error of a query.
        throw new Error('The transaction was rolled back: one of its queries had failed');
      }
      return result;
    } catch (error) {
      broken = !(await undo(client));
      throw error;
    } finally {
      client.off('error', ignore);
      // A connection that could not be cleaned is closed, instead of going back to the pool.
      client.release(broken);
    }
  }
}

function ignore(): void {}

async function undo(client: PoolClient): Promise<boolean> {
  try {
    await client.query('rollback');
    return true;
  } catch {
    return false;
  }
}

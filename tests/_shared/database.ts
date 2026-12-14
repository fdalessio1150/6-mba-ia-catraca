import pg from 'pg';
import { databaseUrl } from './stack.js';

/**
 * The database of the gates, for what the product offers no way to create or read. Vitest runs one
 * process per core, each with its own pool: a bigger one would exhaust the connections of PostgreSQL.
 */
export function createTestPool(): pg.Pool {
  const pool = new pg.Pool({
    connectionString: databaseUrl(),
    max: 2,
    allowExitOnIdle: true,
    // A test that takes every connection and asks for one more fails, instead of waiting forever.
    connectionTimeoutMillis: 10_000,
  });
  // An idle connection lost when a test stops the database: the pool opens another, but without a
  // listener the event would end the process.
  pool.on('error', () => {});
  return pool;
}

/** On a connection of its own, also to another database of the same server. */
export async function queryOnce(sql: string, database?: string): Promise<unknown[]> {
  const client = new pg.Client({ connectionString: databaseUrl(database) });
  await client.connect();
  try {
    const { rows } = await client.query<Record<string, unknown>>({ text: sql });
    return rows;
  } finally {
    await client.end();
  }
}

import pg from 'pg';
import { databaseUrl } from './stack.js';

/**
 * The database of the gates, for what the product offers no way to create or read. Vitest runs one
 * process per core, each with its own pool: a bigger one would exhaust the connections of PostgreSQL.
 */
export function createTestPool(): pg.Pool {
  return new pg.Pool({ connectionString: databaseUrl(), max: 2, allowExitOnIdle: true });
}

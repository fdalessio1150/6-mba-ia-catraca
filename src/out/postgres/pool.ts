import pg from 'pg';
import type { PostgresConfig } from '@/out/postgres/postgres.config.js';

/**
 * `onConnectionLost` receives the error of an idle connection dropped by the database: the pool
 * replaces the connection by itself, but without a listener the error would end the process.
 */
export function createPool(config: PostgresConfig, onConnectionLost: (error: Error) => void): pg.Pool {
  const pool = new pg.Pool({
    connectionString: config.url,
    connectionTimeoutMillis: config.connectionTimeoutMs,
    lock_timeout: config.lockTimeoutMs,
    statement_timeout: config.statementTimeoutMs,
    idle_in_transaction_session_timeout: config.idleInTransactionTimeoutMs,
  });
  pool.on('error', onConnectionLost);
  return pool;
}

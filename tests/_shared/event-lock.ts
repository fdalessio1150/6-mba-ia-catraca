import pg from 'pg';
import { databaseUrl } from './stack.js';

/**
 * Holds the lock of the row of an event on a connection of its own, as a transaction that never ends would. `release`
 * undoes it, and must be called before the test ends: the cleanup deletes the event.
 */
export async function holdEventLock(eventId: string): Promise<Readonly<{ release: () => Promise<void> }>> {
  const holder = new pg.Client({ connectionString: databaseUrl() });
  await holder.connect();
  await holder.query('begin');
  await holder.query('select id from events where id = $1 for update', [eventId]);
  return {
    release: async () => {
      await holder.query('rollback');
      await holder.end();
    },
  };
}

import { setTimeout as sleep } from 'node:timers/promises';
import { readLogs } from '../../scripts/lib.mjs';
import { createTestPool } from './database.js';
import { runningStack } from './stack.js';

const database = createTestPool();

/** Waits until the worker has applied, or ignored, the answer of the gateway about the ticket. */
export async function waitForProcessed(
  ticketId: string,
  { timeoutMs = 5000 }: Readonly<{ timeoutMs?: number }> = {},
): Promise<void> {
  const since = Date.now();
  while (Date.now() - since < timeoutMs) {
    const { rows } = await database.query('select 1 from charges where ticket_id = $1 and processed_at is not null', [
      ticketId,
    ]);
    if (rows.length === 1) {
      return;
    }
    await sleep(25);
  }
  throw new Error(`The charge of ${ticketId} was not processed`);
}

/** The lines of the worker about a ticket, as the JSON of the log: the requests that mention the ticket are not of the worker. */
async function workerLogsNow(ticketId: string): Promise<Record<string, unknown>[]> {
  return (await readLogs(runningStack(), ['app']))
    .split('\n')
    .filter((line) => line.includes(ticketId) && line.includes('"msg":"payment '))
    .map((line) => ({ ...(JSON.parse(line.slice(line.indexOf('{'))) as object), raw: line }));
}

/**
 * The same, once they show up: the worker writes the line after the transaction that the test waits for, and the log
 * of the container comes a little later still. Gives up after 5 s, with what there is.
 */
export async function workerLogs(ticketId: string): Promise<Record<string, unknown>[]> {
  let lines = await workerLogsNow(ticketId);
  for (let attempt = 0; attempt < 50 && lines.length === 0; attempt++) {
    await sleep(100);
    lines = await workerLogsNow(ticketId);
  }
  return lines;
}

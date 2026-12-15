import { expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createTestPool } from '../../_shared/database.js';
import { holdEventLock } from '../../_shared/event-lock.js';
import { createEvent, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, purchase, purchaseOk } from '../../_shared/partner-api.js';

const database = createTestPool();

test('a trava do evento presa além de 5 s: 500 internal_error, e nenhum ingresso criado (M13)', async () => {
  const { browser } = await logInOrganizer();
  const event = await createEvent(browser, { capacity: '5' });
  await publishEvent(browser, event);
  const lock = await holdEventLock(event.id);

  try {
    const started = Date.now();
    const response = await purchase(event.id);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'internal_error' });
    // It waited for the lock until the timeout of the database (A16 of the architecture), and no longer.
    expect(Date.now() - started).toBeGreaterThanOrEqual(4500);
    expect(Date.now() - started).toBeLessThan(9000);
  } finally {
    await lock.release();
  }

  const { rows } = await database.query<{ n: number }>('select count(*)::int as n from tickets where event_id = $1', [
    event.id,
  ]);
  expect(rows[0]?.n).toBe(0);
  expect(await availableSeatsOf(event.id)).toBe(5);
  // The lock was let go, and the event sells again.
  await purchaseOk(event.id);
  expect(await availableSeatsOf(event.id)).toBe(4);
});

import { randomUUID } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { createTestPool } from '../../_shared/database.js';
import { holdEventLock } from '../../_shared/event-lock.js';
import { createEvent, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, purchase, purchaseOk } from '../../_shared/partner-api.js';
import { purchaseOnShowcase, purchaseOnShowcaseOk } from '../../_shared/showcase.js';

const database = createTestPool();
const contentionMessage = 'Muita gente comprando este evento agora. Tente de novo em instantes.';
// The slow final stays pending for seconds in the gates: no seat comes back during the test.
const slowCard = '4000000000000003';

/** A published event of a new organizer. */
async function eventOnSale(capacity: string) {
  const organizer = await logInOrganizer();
  const name = `Disputa ${randomUUID().slice(0, 8)}`;
  const event = await createEvent(organizer.browser, { name, capacity });
  await publishEvent(organizer.browser, event);
  return { name, event };
}

async function ticketCount(eventId: string): Promise<number> {
  const { rows } = await database.query<{ n: number }>('select count(*)::int as n from tickets where event_id = $1', [
    eventId,
  ]);
  return rows[0]?.n ?? 0;
}

describe('vitrine e API disputam as mesmas vagas (M16, R07)', () => {
  test.each([1, 2, 3, 4, 5])(
    'rodada %i: 15 pela vitrine e 15 pela API, lotação 5: exatamente 5 aceitas e 25 esgotadas',
    async () => {
      const { name, event } = await eventOnSale('5');
      const participant = await signUpParticipant();

      const [showcase, api] = await Promise.all([
        Promise.all(Array.from({ length: 15 }, () => purchaseOnShowcase(participant.browser, event.id, slowCard))),
        Promise.all(
          Array.from({ length: 15 }, (_, index) =>
            purchase(event.id, { card: slowCard, email: `rajada${index}@example.com` }),
          ),
        ),
      ]);

      const accepted = showcase.filter(({ status }) => status === 303).length + api.filter(({ status }) => status === 202).length;
      const soldOutPages = showcase.filter(({ status, html }) => status === 422 && html.includes('Ingressos esgotados'));
      const soldOutApi = api.filter(({ status, body }) => status === 409 && JSON.stringify(body) === '{"error":"sold_out"}');
      const statuses = [...showcase.map(({ status }) => status), ...api.map(({ status }) => status)];
      expect(accepted, statuses.join(' ')).toBe(5);
      expect(soldOutPages.length + soldOutApi.length, statuses.join(' ')).toBe(25);
      for (const page of soldOutPages) {
        expect(page.html).toContain(name);
      }
      expect(await availableSeatsOf(event.id)).toBe(0);
      expect(await ticketCount(event.id)).toBe(5);
    },
  );
});

test('o mesmo envio duas vezes, com 2 vagas: dois 303, com ingressos diferentes (M17, A9)', async () => {
  const { event } = await eventOnSale('2');
  const participant = await signUpParticipant();

  // As the double click without JavaScript sends it: the same form, twice, at once.
  const tickets = await Promise.all([
    purchaseOnShowcaseOk(participant.browser, event.id, slowCard),
    purchaseOnShowcaseOk(participant.browser, event.id, slowCard),
  ]);

  expect(new Set(tickets).size).toBe(2);
  const { rows } = await database.query<{ id: string }>(
    'select id from tickets where account_id = $1 and event_id = $2 order by id',
    [participant.id, event.id],
  );
  expect(rows.map(({ id }) => id)).toEqual([...tickets].sort());
  expect(await availableSeatsOf(event.id)).toBe(0);
});

test('a trava do evento presa além de 5 s: 503 com a mensagem da disputa, e nenhum ingresso (M18)', async () => {
  const { event } = await eventOnSale('5');
  const participant = await signUpParticipant();
  const lock = await holdEventLock(event.id);

  try {
    const started = Date.now();
    const page = await purchaseOnShowcase(participant.browser, event.id);

    expect(page.status).toBe(503);
    expect(page.html).toContain(`>${contentionMessage}</h1>`);
    // It waited for the lock until the timeout of the database (A16 of the architecture), and no longer.
    expect(Date.now() - started).toBeGreaterThanOrEqual(4500);
    expect(Date.now() - started).toBeLessThan(9000);
  } finally {
    await lock.release();
  }

  expect(await ticketCount(event.id)).toBe(0);
  expect(await availableSeatsOf(event.id)).toBe(5);
  // The lock was let go, and the event sells again, on both channels.
  await purchaseOnShowcaseOk(participant.browser, event.id, slowCard);
  await purchaseOk(event.id, { card: slowCard });
  expect(await availableSeatsOf(event.id)).toBe(3);
});

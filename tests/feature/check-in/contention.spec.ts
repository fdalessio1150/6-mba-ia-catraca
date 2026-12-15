import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { holdEventLock } from '../../_shared/event-lock.js';
import { createEvent, publishEvent, type TestEvent } from '../../_shared/events.js';
import { callApi, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';

const allowed = 'Entrada liberada';
const alreadyUsed = 'Ingresso já utilizado';
const contention = 'Muita gente comprando este evento agora. Tente de novo em instantes.';

const database = createTestPool();

async function publishedEvent(browser: Browser): Promise<TestEvent> {
  const event = await createEvent(browser);
  await publishEvent(browser, event);
  return event;
}

/** A ticket bought through the API with the card that the gateway approves, already confirmed. */
async function confirmedTicket(eventId: string): Promise<Readonly<{ ticketId: string; code: string }>> {
  const since = Date.now();
  const { ticketId, code } = await purchaseOk(eventId);
  await waitForStatus(ticketId, 'confirmed', { since });
  return { ticketId, code };
}

/** The check-in through the form of the management page. */
function checkIn(browser: Browser, event: TestEvent, code: string): Promise<Page> {
  return browser.submit(`${event.path}/check-ins`, { code });
}

/** The section "Check-in" of the management page, or `''` if there is none. */
function checkInSection({ html }: Page): string {
  const start = html.indexOf('<section class="check-in"');
  return start === -1 ? '' : html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
}

async function checkedInAtOf(ticketId: string): Promise<Date | null> {
  const { rows } = await database.query<{ checked_in_at: Date | null }>(
    'select checked_in_at from tickets where id = $1',
    [ticketId],
  );
  return rows[0]?.checked_in_at ?? null;
}

async function checkedInOf(ticketId: string): Promise<unknown> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  expect(status).toBe(200);
  return (body as { checkedIn: unknown }).checkedIn;
}

describe('o mesmo código em envios ao mesmo tempo (M3, A9)', () => {
  test('10 rodadas de 5 envios: em cada uma, exatamente um "Entrada liberada" e os outros, "Ingresso já utilizado"', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);

    for (let round = 1; round <= 10; round++) {
      const { ticketId, code } = await confirmedTicket(event.id);

      const pages = await Promise.all(Array.from({ length: 5 }, () => checkIn(browser, event, code)));

      const label = `rodada ${round}: ${pages.map(({ status }) => status).join(' ')}`;
      const allowedPages = pages.filter(({ status }) => status === 303);
      const refusedPages = pages.filter(({ status }) => status !== 303);
      expect(allowedPages, label).toHaveLength(1);
      expect(allowedPages[0]?.location, label).toBe(`${event.path}?checked-in=${ticketId}`);
      for (const page of refusedPages) {
        expect(page.status, label).toBe(422);
        const section = checkInSection(page);
        expect(section, label).toContain(`<p class="error" role="alert">${alreadyUsed}</p>`);
        expect(section, label).not.toContain(allowed);
      }
      const managed = await browser.open(allowedPages[0]?.location ?? '');
      expect(checkInSection(managed), label).toContain(`<p class="notice" role="status">${allowed}</p>`);
      expect(checkInSection(managed), label).toContain(`Código: ${code}`);
      expect(await checkedInOf(ticketId), label).toBe(true);
    }
  });
});

describe('disputa pela trava do evento (M17, A10)', () => {
  test('a trava presa além de 5 s: 503 com a mensagem da disputa, e o ingresso continua sem check-in', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    const lock = await holdEventLock(event.id);

    let page: Page;
    let waited: number;
    try {
      const started = Date.now();
      page = await checkIn(browser, event, code);
      waited = Date.now() - started;
    } finally {
      await lock.release();
    }

    expect(page.status).toBe(503);
    expect(page.html).toContain(`>${contention}</h1>`);
    expect(page.html).not.toContain(allowed);
    // It waited for the lock until the timeout of the database (A16 of the architecture), and no longer.
    expect(waited).toBeGreaterThanOrEqual(4500);
    expect(waited).toBeLessThan(9000);
    expect(await checkedInAtOf(ticketId)).toBeNull();
    expect(await checkedInOf(ticketId)).toBe(false);
    // The lock was let go, and the same code lets the ticket in.
    expect((await checkIn(browser, event, code)).location).toBe(`${event.path}?checked-in=${ticketId}`);
  });
});

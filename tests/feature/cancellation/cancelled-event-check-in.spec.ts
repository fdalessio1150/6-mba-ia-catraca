import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { readLogs } from '../../../scripts/lib.mjs';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { cancelledEvent, publishedEvent, type TestEvent } from '../../_shared/events.js';
import { callApi, confirmedTicket, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';
import { runningStack } from '../../_shared/stack.js';

const allowed = 'Entrada liberada';
// The slow final stays pending for at least 3 s in the gates, and the cancellation comes before that.
const slowCard = '4000000000000003';

function checkIn(browser: Browser, event: TestEvent, code: string): Promise<Page> {
  return browser.submit(`${event.path}/check-ins`, { code });
}

async function cancel(browser: Browser, event: TestEvent): Promise<void> {
  expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);
}

/** The section "Check-in" of the management page, or `''` if there is none. */
function checkInSection({ html }: Page): string {
  const start = html.indexOf('<section class="check-in"');
  return start === -1 ? '' : html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
}

/** The status and the check-in of a ticket, as the API tells them. */
async function stateOf(ticketId: string): Promise<unknown> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  expect(status).toBe(200);
  const ticket = body as { status: unknown; checkedIn: unknown };
  return { status: ticket.status, checkedIn: ticket.checkedIn };
}

/** 422 with the management page of the cancelled event, and in the check-in section only this message and the code. */
function expectRefusal(page: Page, message: string, code: string): void {
  expect(page.status, code).toBe(422);
  expect(page.html, code).toContain('<span class="status">Cancelado</span>');
  expect(page.html, code).not.toContain(allowed);
  const section = checkInSection(page);
  expect(section.match(/(?:role="alert"|role="status")>[^<]*/g), code).toEqual([`role="alert">${message}`]);
  expect(section, code).toContain(`<p>Código: ${code}</p>`);
}

test('a gestão do cancelado continua com o campo do código, sem resultado (M15, A10)', async () => {
  const { browser } = await logInOrganizer();
  const event = await cancelledEvent(browser);

  const page = await browser.open(event.path);

  expect(page.status).toBe(200);
  const section = checkInSection(page);
  expect(section).toContain(`<form method="post" action="${event.path}/check-ins">`);
  expect(section).toMatch(/<input [^>]*name="code"/);
  expect(section).toContain('Fazer check-in</button>');
  expect(section).not.toContain('role="alert"');
  expect(section).not.toContain('role="status"');
});

test('ingresso do evento, em qualquer status: 422, "Evento cancelado", e o ingresso não muda (M19)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);
  const used = await confirmedTicket(event.id);
  expect((await checkIn(browser, event, used.code)).status).toBe(303);
  const unused = await confirmedTicket(event.id);
  const since = Date.now();
  const declined = await purchaseOk(event.id, { card: '4000000000000002' });
  await waitForStatus(declined.ticketId, 'declined', { since });
  const pending = await purchaseOk(event.id, { card: slowCard });
  await cancel(browser, event);

  for (const [{ ticketId, code }, state] of [
    [used, { status: 'refunded', checkedIn: true }],
    [unused, { status: 'refunded', checkedIn: false }],
    [pending, { status: 'cancelled', checkedIn: false }],
    [declined, { status: 'declined', checkedIn: false }],
  ] as const) {
    expectRefusal(await checkIn(browser, event, code), 'Evento cancelado', code);
    expect(await stateOf(ticketId), code).toEqual(state);
  }
});

test('código de outro evento, ou que não existe: 422, ingresso inválido, e o outro ingresso não muda (M20)', async () => {
  const { browser } = await logInOrganizer();
  const event = await cancelledEvent(browser);
  const other = await publishedEvent(browser);
  const elsewhere = await confirmedTicket(other.id);

  for (const code of [elsewhere.code, 'ZZZZZZZZ']) {
    expectRefusal(await checkIn(browser, event, code), 'Ingresso inválido para este evento', code);
  }
  expect(await stateOf(elsewhere.ticketId)).toEqual({ status: 'confirmed', checkedIn: false });
});

test('?checked-in= de uma entrada de antes do cancelamento não mostra resultado (M15, A17)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);
  const { code } = await confirmedTicket(event.id);
  const address = (await checkIn(browser, event, code)).location ?? '';
  expect(checkInSection(await browser.open(address))).toContain(allowed);
  await cancel(browser, event);

  const page = await browser.open(address);

  expect(page.status).toBe(200);
  expect(page.html).not.toContain(allowed);
  expect(page.html).not.toContain(code);
  expect(checkInSection(page)).toContain(`<form method="post" action="${event.path}/check-ins">`);
});

describe('o log do check-in no cancelado (A10)', () => {
  /** The lines of the check-ins of an event, which reach the log of the container a little after the answer. */
  async function checkInLogs(eventId: string): Promise<string[]> {
    let lines: string[] = [];
    for (let attempt = 0; attempt < 50 && lines.length === 0; attempt++) {
      lines = (await readLogs(runningStack(), ['app']))
        .split('\n')
        .filter((line) => line.includes(eventId) && line.includes('"msg":"check-in"'));
      if (lines.length === 0) {
        await sleep(100);
      }
    }
    return lines;
  }

  test('diz o evento, o ingresso e event_cancelled, sem o código', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    await cancel(browser, event);

    await checkIn(browser, event, code);

    const lines = await checkInLogs(event.id);
    expect(lines).toHaveLength(1);
    const [line = ''] = lines;
    expect(JSON.parse(line.slice(line.indexOf('{')))).toMatchObject({
      level: 30,
      eventId: event.id,
      ticketId,
      outcome: 'event_cancelled',
    });
    expect(line).not.toContain(code);
  });
});

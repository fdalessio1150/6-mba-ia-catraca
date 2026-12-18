import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { readLogs } from '../../../scripts/lib.mjs';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createEvent, type EventFields, publishEvent, startingIn, type TestEvent } from '../../_shared/events.js';
import {
  availableSeatsOf,
  callApi,
  confirmedTicket,
  purchaseOk,
  ticketStatusOf,
  waitForStatus,
} from '../../_shared/partner-api.js';
import { runningStack } from '../../_shared/stack.js';

const warning =
  'Cancelar é irreversível: o evento sai da vitrine e da API de parceiros, não vende mais e não pode ser editado nem publicado de novo. Os ingressos confirmados serão estornados e os pendentes, cancelados.';
const notice =
  '<p class="notice" role="status">Evento cancelado. Os ingressos confirmados foram estornados e os pendentes, cancelados.</p>';
const started = 'O evento já começou e não pode mais ser editado.';
// The slow final stays pending for at least 3 s in the gates, and the cancellation comes before that.
const slowCard = '4000000000000003';

/** A new event of the organizer of `browser`, already published. */
async function publishedEvent(browser: Browser, chosen: Partial<EventFields> = {}): Promise<TestEvent> {
  const event = await createEvent(browser, chosen);
  await publishEvent(browser, event);
  return event;
}

/** The section "Cancelar evento" of the management page, or `''` if there is none. */
function cancellationSection({ html }: Page): string {
  const start = html.indexOf('<section class="cancellation"');
  return start === -1 ? '' : html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
}

/** Sends the confirmation, which must be accepted, and opens the page that it leads to. */
async function cancel(browser: Browser, event: TestEvent): Promise<Page> {
  const page = await browser.submit(`${event.path}/cancellation`);
  expect(page.status).toBe(303);
  expect(page.location).toBe(`${event.path}?notice=cancelled`);
  return browser.open(page.location ?? '');
}

describe('a seção "Cancelar evento" na página de gestão (M1, A2)', () => {
  test('no publicado: no fim, depois da edição, com o link para a confirmação', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);

    const page = await browser.open(event.path);

    expect(page.status).toBe(200);
    const section = cancellationSection(page);
    expect(section).toContain('<h2 id="cancellation-title">Cancelar evento</h2>');
    expect(section).toContain(`href="${event.path}/cancellation"`);
    expect(page.html.indexOf(section)).toBeGreaterThan(page.html.indexOf('Salvar alterações</button>'));
  });

  test('no rascunho, não aparece', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);

    const page = await browser.open(event.path);

    expect(page.status).toBe(200);
    expect(page.html).not.toContain(`${event.path}/cancellation`);
  });
});

test('a confirmação mostra os dados salvos e o aviso, e não cancela (M2)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { name: 'Show <em>irreversível</em>' });

  const page = await browser.open(`${event.path}/cancellation`);

  expect(page.status).toBe(200);
  for (const text of [
    warning,
    'Show &lt;em&gt;irreversível&lt;/em&gt;',
    '31/01/2099 às 21:00',
    'Bar do Porto',
    '<dd>50</dd>',
    'R$ 100,00',
    `<form method="post" action="${event.path}/cancellation">`,
    'Sim, cancelar o evento</button>',
  ]) {
    expect(page.html).toContain(text);
  }
  expect(page.html).toMatch(new RegExp(`href="${event.path}">Voltar sem cancelar</a>`));
  expect((await browser.open(event.path)).html).toContain('<span class="status">Publicado</span>');
  expect(await availableSeatsOf(event.id)).toBe(50);
});

describe('confirmar cancela o evento (R11)', () => {
  test('sem ingressos: volta à gestão com o aviso e "Cancelado", e sai da API (M5)', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);

    const managed = await cancel(browser, event);

    expect(managed.status).toBe(200);
    expect(managed.html).toContain(notice);
    expect(managed.html).toContain('<span class="status">Cancelado</span>');
    expect(cancellationSection(managed)).toBe('');
    expect(await availableSeatsOf(event.id)).toBeUndefined();
  });

  test('confirmados estornados e pendentes cancelados já na primeira consulta; o recusado fica (M3)', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const other = await publishedEvent(browser);
    const confirmed = await confirmedTicket(event.id);
    const elsewhere = await confirmedTicket(other.id);
    const declined = await purchaseOk(event.id, { card: '4000000000000002' });
    await waitForStatus(declined.ticketId, 'declined', { since: Date.now() });
    const pending = await purchaseOk(event.id, { card: slowCard });

    await cancel(browser, event);

    expect(await ticketStatusOf(confirmed.ticketId)).toBe('refunded');
    expect(await ticketStatusOf(pending.ticketId)).toBe('cancelled');
    expect(await ticketStatusOf(declined.ticketId)).toBe('declined');
    expect(await ticketStatusOf(elsewhere.ticketId)).toBe('confirmed');
  });

  test('o estornado que passou pelo check-in continua com checkedIn (M3, M12, A16)', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    expect((await browser.submit(`${event.path}/check-ins`, { code })).status).toBe(303);

    await cancel(browser, event);

    const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
    expect(status).toBe(200);
    expect(body).toEqual({ ticketId, code, eventId: event.id, status: 'refunded', checkedIn: true });
  });

  test('o que já começou também: a seção aparece sem a edição, e a confirmação cancela (M1, M4)', async () => {
    const { browser } = await logInOrganizer();
    const startsAt = Date.now() + 6000;
    const event = await publishedEvent(browser, { startsAt: startingIn(6) });
    const { ticketId } = await confirmedTicket(event.id);
    await sleep(Math.max(0, startsAt - Date.now()) + 1500);
    const before = await browser.open(event.path);
    expect(before.html).toContain(started);
    expect(cancellationSection(before)).toContain(`href="${event.path}/cancellation"`);

    const managed = await cancel(browser, event);

    expect(managed.html).toContain(notice);
    expect(managed.html).toContain('<span class="status">Cancelado</span>');
    expect(await ticketStatusOf(ticketId)).toBe('refunded');
  });
});

/** The lines of the cancellation of an event, which reach the log of the container a little after the answer. */
async function cancellationLogs(eventId: string): Promise<Record<string, unknown>[]> {
  let lines: string[] = [];
  for (let attempt = 0; attempt < 50 && lines.length === 0; attempt++) {
    lines = (await readLogs(runningStack(), ['app']))
      .split('\n')
      .filter((line) => line.includes(eventId) && line.includes('"msg":"event cancelled"'));
    if (lines.length === 0) {
      await sleep(100);
    }
  }
  return lines.map((line) => JSON.parse(line.slice(line.indexOf('{'))) as Record<string, unknown>);
}

test('o log diz o evento e quantos ingressos foram estornados e cancelados (A14)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);
  await confirmedTicket(event.id);
  await purchaseOk(event.id, { card: slowCard });
  await purchaseOk(event.id, { card: slowCard });

  await cancel(browser, event);

  const lines = await cancellationLogs(event.id);
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({ level: 30, eventId: event.id, refunded: 1, cancelledTickets: 2 });
});

import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import type { Page } from '../../_shared/browser.js';
import { holdEventLock } from '../../_shared/event-lock.js';
import { eventFields, publishedEvent } from '../../_shared/events.js';
import {
  availableSeatsOf,
  confirmedTicket,
  purchase,
  purchaseOk,
  type Purchase,
  ticketStatusOf,
} from '../../_shared/partner-api.js';
import { purchaseOnShowcase } from '../../_shared/showcase.js';
import { waitForProcessed, workerLogs } from '../../_shared/worker.js';

const contention = 'Muita gente comprando este evento agora. Tente de novo em instantes.';
const eventCancelled = 'O evento foi cancelado e não pode mais ser alterado.';
const rounds = 10;

/** What a purchase ended in: the ticket, or `undefined` if the event was no longer on sale. Any other answer fails. */
type Outcome = string | undefined;

async function buyThroughApi(eventId: string): Promise<Outcome> {
  const { status, body } = await purchase(eventId);
  if (status === 404) {
    expect(body).toEqual({ error: 'event_not_available' });
    return undefined;
  }
  expect(status).toBe(202);
  return (body as Purchase).ticketId;
}

function ticketOnShowcase(page: Page): Outcome {
  if (page.status === 404) {
    expect(page.html).toContain('Este evento não está mais à venda.');
    return undefined;
  }
  expect(page.status).toBe(303);
  const ticketId = new URL(page.location ?? '', 'http://catraca').searchParams.get('ticket');
  expect(ticketId).toMatch(/^tkt_/);
  return ticketId ?? undefined;
}

/**
 * Ten rounds, each in a new event with 10 seats: 10 purchases and the cancellation at the same time. The cancellation is
 * sent later in each round, so that both orders of the lock happen.
 */
async function expectNoneConfirmed(buy: (eventId: string) => Promise<Outcome>): Promise<void> {
  const { browser } = await logInOrganizer();
  const accepted: string[] = [];

  for (let round = 1; round <= rounds; round++) {
    const event = await publishedEvent(browser, { capacity: '10' });
    const before = Array.from({ length: round }, () => buy(event.id));
    const cancellation = browser.submit(`${event.path}/cancellation`);
    const after = Array.from({ length: 10 - round }, () => buy(event.id));
    const [page, ...outcomes] = await Promise.all([cancellation, ...before, ...after]);

    expect(page.status, `rodada ${round}`).toBe(303);
    const tickets = outcomes.filter((ticketId) => ticketId !== undefined);
    for (const ticketId of tickets) {
      expect(['cancelled', 'refunded'], `rodada ${round}`).toContain(await ticketStatusOf(ticketId));
    }
    accepted.push(...tickets);
  }

  // Without an accepted purchase there would be nothing to settle, and the test would prove nothing.
  expect(accepted.length).toBeGreaterThan(0);
  for (const ticketId of accepted) {
    await waitForProcessed(ticketId);
    expect(['cancelled', 'refunded']).toContain(await ticketStatusOf(ticketId));
  }
}

test('a resposta do gateway que vence depois do cancelamento não muda o ingresso: log "payment ignored" (M13, A13)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);
  // Pending for at least 3 s in the gates, and then approved.
  const { ticketId } = await purchaseOk(event.id, { card: '4000000000000003' });
  expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);
  expect(await ticketStatusOf(ticketId)).toBe('cancelled');

  await waitForProcessed(ticketId, { timeoutMs: 10_000 });

  expect(await ticketStatusOf(ticketId)).toBe('cancelled');
  const logs = await workerLogs(ticketId);
  expect(logs).toHaveLength(1);
  expect(logs[0]).toMatchObject({ msg: 'payment ignored', ticketId });
});

describe('compras ao mesmo tempo que o cancelamento: nenhum ingresso termina confirmado (M14, A12)', () => {
  test('pela API: 10 rodadas de 10 compras', async () => {
    await expectNoneConfirmed(buyThroughApi);
  });

  test('pela vitrine: 10 rodadas de 10 compras', async () => {
    const { browser } = await signUpParticipant();

    await expectNoneConfirmed(async (eventId) => ticketOnShowcase(await purchaseOnShowcase(browser, eventId)));
  });
});

test('editar ao mesmo tempo que o cancelamento: 10 rodadas, e o cancelado só tem os dados novos se a edição veio antes (M17)', async () => {
  const { browser } = await logInOrganizer();

  for (let round = 1; round <= rounds; round++) {
    const event = await publishedEvent(browser);
    const edit = () => browser.submit(event.path, { ...eventFields, name: 'Outro nome' });
    const cancel = () => browser.submit(`${event.path}/cancellation`);

    // Each one goes first in half of the rounds.
    let edited: Page;
    let cancelled: Page;
    if (round % 2 === 0) {
      [edited, cancelled] = await Promise.all([edit(), cancel()]);
    } else {
      [cancelled, edited] = await Promise.all([cancel(), edit()]);
    }

    const label = `rodada ${round}: edição ${edited.status}`;
    expect(cancelled.status, label).toBe(303);
    expect([303, 422], label).toContain(edited.status);
    if (edited.status === 422) {
      expect(edited.html, label).toContain(`<p class="error" role="alert">${eventCancelled}</p>`);
    }
    const { html } = await browser.open(event.path);
    expect(html, label).toContain('<span class="status">Cancelado</span>');
    expect(html, label).toContain(`<h1>${edited.status === 303 ? 'Outro nome' : eventFields.name}</h1>`);
  }
});

test('a trava presa além de 5 s: 503 com a mensagem da disputa, e o evento continua publicado e os ingressos, confirmados (M24)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);
  const { ticketId } = await confirmedTicket(event.id);
  const lock = await holdEventLock(event.id);

  let page: Page;
  let waited: number;
  try {
    const started = Date.now();
    page = await browser.submit(`${event.path}/cancellation`);
    waited = Date.now() - started;
  } finally {
    await lock.release();
  }

  expect(page.status).toBe(503);
  expect(page.html).toContain(`>${contention}</h1>`);
  // It waited for the lock until the timeout of the database (A16 of the architecture), and no longer.
  expect(waited).toBeGreaterThanOrEqual(4500);
  expect(waited).toBeLessThan(9000);
  expect((await browser.open(event.path)).html).toContain('<span class="status">Publicado</span>');
  expect(await ticketStatusOf(ticketId)).toBe('confirmed');
  expect(await availableSeatsOf(event.id)).toBe(49);
  // The lock was let go, and the same confirmation cancels.
  expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);
  expect(await ticketStatusOf(ticketId)).toBe('refunded');
});

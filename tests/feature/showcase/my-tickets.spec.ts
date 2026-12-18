import { randomUUID } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import type { Browser } from '../../_shared/browser.js';
import { createEvent, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, callApi, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';
import { purchaseOnShowcaseOk } from '../../_shared/showcase.js';

const empty = 'Você ainda não comprou nenhum ingresso.';
const received = 'Compra recebida.';
const inReview = 'Pagamento em análise. Recarregue a página para ver o resultado.';
// The slow final stays pending for seconds in the gates (A11 of the spec of F04).
const slowCard = '4000000000000003';

function unique(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}

/** A published event of a new organizer. */
async function eventOnSale(chosen: Parameters<typeof createEvent>[1] = {}) {
  const organizer = await logInOrganizer();
  const name = unique('Meus');
  const event = await createEvent(organizer.browser, { name, ...chosen });
  await publishEvent(organizer.browser, event);
  return { name, id: event.id };
}

/** The code of the ticket, as the API tells it. */
async function codeOf(ticketId: string): Promise<string> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  if (status !== 200) {
    throw new Error(`The ticket ${ticketId} did not answer 200: ${status} ${JSON.stringify(body)}`);
  }
  return (body as { code: string }).code;
}

/** "Meus ingressos", which must answer 200. */
async function myTickets(browser: Browser, query = ''): Promise<string> {
  const page = await browser.open(`/my-tickets${query}`);
  expect(page.status).toBe(200);
  return page.html;
}

/** Each ticket of the list, from its `<li` to the next one. */
function cards(html: string): string[] {
  return html.split('<li').slice(1);
}

/** The card of the ticket with this code; fails if there is not exactly one. */
function cardOf(html: string, code: string): string {
  const found = cards(html).filter((card) => card.includes(code));
  expect(found, code).toHaveLength(1);
  return found[0] ?? '';
}

describe('GET /my-tickets: participante com ingressos (M21)', () => {
  test('cada um com o evento (link), a data, "Pendente", o código e o aviso, do mais recente ao mais antigo', async () => {
    const first = await eventOnSale({ startsAt: '2099-01-31T21:00' });
    const second = await eventOnSale({ startsAt: '2098-06-01T20:30' });
    const { browser } = await signUpParticipant();
    const firstCode = await codeOf(await purchaseOnShowcaseOk(browser, first.id, slowCard));
    const secondCode = await codeOf(await purchaseOnShowcaseOk(browser, second.id, slowCard));

    const html = await myTickets(browser);

    expect(html).toContain('<h1>Meus ingressos</h1>');
    expect(html).not.toContain(empty);
    expect(cards(html)).toHaveLength(2);
    expect(html.indexOf(second.name)).toBeLessThan(html.indexOf(first.name));
    const firstCard = cardOf(html, firstCode);
    expect(firstCard).toContain(`<a href="/events/${first.id}">${first.name}</a>`);
    expect(firstCard).toContain('31/01/2099 às 21:00');
    const secondCard = cardOf(html, secondCode);
    expect(secondCard).toContain(`<a href="/events/${second.id}">${second.name}</a>`);
    expect(secondCard).toContain('01/06/2098 às 20:30');
    for (const card of [firstCard, secondCard]) {
      expect(card).toContain('Pendente');
      expect(card).toContain(inReview);
      // Neither the price nor the check-in (A12 of the spec of F05).
      expect(card).not.toContain('R$');
      expect(card).not.toMatch(/check-in/i);
    }
    // Without `?ticket=`, nothing is highlighted.
    expect(html).not.toContain(received);
  });
});

describe('GET /my-tickets: participante sem ingressos (M22)', () => {
  test('200, o aviso e o link para a vitrine', async () => {
    const { browser } = await signUpParticipant();

    const html = await myTickets(browser);

    expect(html).toContain(empty);
    expect(cards(html)).toHaveLength(0);
    expect(html).toMatch(/<a href="\/">[^<]+<\/a>/);
  });
});

describe('GET /my-tickets: só os da conta (M23)', () => {
  test('o de outro participante e o da API com o e-mail dele não aparecem', async () => {
    const event = await eventOnSale();
    const participant = await signUpParticipant();
    const other = await signUpParticipant();
    const mine = await codeOf(await purchaseOnShowcaseOk(participant.browser, event.id, slowCard));
    const others = await codeOf(await purchaseOnShowcaseOk(other.browser, event.id, slowCard));
    const { code: byApi } = await purchaseOk(event.id, { card: slowCard, email: participant.email });

    const html = await myTickets(participant.browser);

    expect(cards(html)).toHaveLength(1);
    expect(html).toContain(mine);
    expect(html).not.toContain(others);
    expect(html).not.toContain(byApi);
  });
});

describe('GET /my-tickets?ticket= (M24)', () => {
  test('o ingresso dele em destaque, com "Compra recebida."; o F5 repete', async () => {
    const event = await eventOnSale();
    const { browser } = await signUpParticipant();
    const older = await codeOf(await purchaseOnShowcaseOk(browser, event.id, slowCard));
    const ticketId = await purchaseOnShowcaseOk(browser, event.id, slowCard);
    const code = await codeOf(ticketId);

    for (let open = 0; open < 2; open++) {
      const html = await myTickets(browser, `?ticket=${ticketId}`);

      expect(html.split(received)).toHaveLength(2);
      expect(cardOf(html, code)).toContain(received);
      expect(cardOf(html, older)).not.toContain(received);
    }
  });

  test('de outro, inexistente ou mal formado: a página sem destaque nem aviso', async () => {
    const event = await eventOnSale();
    const participant = await signUpParticipant();
    const other = await signUpParticipant();
    const mine = await codeOf(await purchaseOnShowcaseOk(participant.browser, event.id, slowCard));
    const others = await purchaseOnShowcaseOk(other.browser, event.id, slowCard);

    for (const query of [
      `?ticket=${others}`,
      '?ticket=tkt_naoexiste000000',
      '?ticket=%E2%9C%93',
      '?ticket=%00',
      '?ticket=',
      `?ticket=${others}&ticket=${others}`,
    ]) {
      const html = await myTickets(participant.browser, query);

      expect(html, query).not.toContain(received);
      expect(cardOf(html, mine)).toContain('Pendente');
      expect(cards(html)).toHaveLength(1);
    }
  });
});

describe('o pagamento visto em "Meus ingressos"', () => {
  test('final 0001: confirmado em até 5 s, "Confirmado" sem o aviso, e sem check-in na API (M19)', async () => {
    const event = await eventOnSale();
    const { browser } = await signUpParticipant();

    const since = Date.now();
    const ticketId = await purchaseOnShowcaseOk(browser, event.id, '4000000000000001');
    const elapsed = await waitForStatus(ticketId, 'confirmed', { since });

    expect(elapsed).toBeLessThanOrEqual(5000);
    const { body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
    expect(body).toMatchObject({ ticketId, status: 'confirmed', checkedIn: false });
    const card = cardOf(await myTickets(browser), await codeOf(ticketId));
    expect(card).toContain('Confirmado');
    expect(card).not.toContain('Pendente');
    expect(card).not.toContain(inReview);
  });

  test('final 0002: recusado em até 5 s, "Recusado" sem o aviso, e a vaga volta (M20)', async () => {
    const event = await eventOnSale({ capacity: '1' });
    const { browser } = await signUpParticipant();

    const since = Date.now();
    const ticketId = await purchaseOnShowcaseOk(browser, event.id, '4000000000000002');
    const elapsed = await waitForStatus(ticketId, 'declined', { since });

    expect(elapsed).toBeLessThanOrEqual(5000);
    expect(await availableSeatsOf(event.id)).toBe(1);
    const card = cardOf(await myTickets(browser), await codeOf(ticketId));
    expect(card).toContain('Recusado');
    expect(card).not.toContain('Pendente');
    expect(card).not.toContain(inReview);
  });
});

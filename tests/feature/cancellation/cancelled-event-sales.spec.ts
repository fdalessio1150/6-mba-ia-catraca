import { randomUUID } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { cancelledEvent, createEvent, publishedEvent, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, callApi, purchase, ticketStatusOf, waitForStatus } from '../../_shared/partner-api.js';
import { purchaseOnShowcase, purchaseOnShowcaseOk } from '../../_shared/showcase.js';

const eventCancelled = 'O evento foi cancelado.';
const paymentDeclined = 'O pagamento foi recusado.';
const noTickets = 'Você ainda não comprou nenhum ingresso.';
// The slow final stays pending for at least 3 s in the gates, and the cancellation comes before that.
const slowCard = '4000000000000003';

function unique(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}

/** The code of the ticket, as the API tells it. */
async function codeOf(ticketId: string): Promise<string> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  expect(status).toBe(200);
  return (body as { code: string }).code;
}

/** The ticket with this code in "Meus ingressos", from its `<li` to the next one; fails if there is not exactly one. */
function cardOf(html: string, code: string): string {
  const found = html.split('<li').filter((card) => card.includes(code));
  expect(found, code).toHaveLength(1);
  return found[0] ?? '';
}

test('sai da listagem da API e da vitrine, que o mostravam (M8)', async () => {
  const { browser } = await logInOrganizer();
  const name = unique('Sai da venda');
  const event = await publishedEvent(browser, { name });
  const visitor = new Browser();
  expect(await availableSeatsOf(event.id)).toBe(50);
  expect((await visitor.open('/')).html).toContain(name);

  expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);

  expect(await availableSeatsOf(event.id)).toBeUndefined();
  const showcase = await visitor.open('/');
  expect(showcase.status).toBe(200);
  expect(showcase.html).not.toContain(name);
});

test('a compra pela API dá 404 event_not_available (M9)', async () => {
  const { browser } = await logInOrganizer();
  const { id } = await cancelledEvent(browser);

  const { status, body } = await purchase(id);

  expect(status).toBe(404);
  expect(body).toEqual({ error: 'event_not_available' });
});

describe('a página do evento e a compra pela vitrine (M10)', () => {
  test('abrir dá 404, sem nenhum dado do evento, para qualquer um', async () => {
    const { browser } = await logInOrganizer();
    const name = unique('Página fechada');
    const { id } = await cancelledEvent(browser, { name });
    const participant = await signUpParticipant();

    for (const reader of [new Browser(), participant.browser, browser]) {
      const page = await reader.open(`/events/${id}`);

      expect(page.status).toBe(404);
      expect(page.html).toContain('Este evento não está à venda.');
      expect(page.html).not.toContain(name);
      expect(page.html).not.toContain('Bar do Porto');
    }
  });

  test('comprar com a página aberta antes do cancelamento dá 404, e nada é comprado', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser, { name: unique('Página aberta') });
    await publishEvent(browser, event);
    const participant = await signUpParticipant();
    expect((await participant.browser.open(`/events/${event.id}`)).html).toContain('name="cardNumber"');
    expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);

    const page = await purchaseOnShowcase(participant.browser, event.id);

    expect(page.status).toBe(404);
    expect(page.html).toContain('Este evento não está mais à venda.');
    expect((await participant.browser.open('/my-tickets')).html).toContain(noTickets);
  });
});

test('"Meus ingressos" mostra "Estornado" e "Cancelado", com os códigos e o motivo; o recusado, sempre o do pagamento, antes do cancelamento (M11, M27, M28)', async () => {
  const { browser: organizer } = await logInOrganizer();
  const event = await publishedEvent(organizer);
  const { browser } = await signUpParticipant();
  const since = Date.now();
  const confirmed = await purchaseOnShowcaseOk(browser, event.id);
  const declined = await purchaseOnShowcaseOk(browser, event.id, '4000000000000002');
  await waitForStatus(confirmed, 'confirmed', { since });
  await waitForStatus(declined, 'declined', { since });
  const pending = await purchaseOnShowcaseOk(browser, event.id, slowCard);
  const onSale = (await browser.open('/my-tickets')).html;
  expect(onSale).not.toContain(eventCancelled);
  const declinedOnSale = cardOf(onSale, await codeOf(declined));
  expect(declinedOnSale).toContain('<span class="status">Recusado</span>');
  expect(declinedOnSale).toContain(paymentDeclined);
  // Only the declined one: the confirmed and the pending do not say it.
  expect(onSale.split(paymentDeclined)).toHaveLength(2);

  expect((await organizer.submit(`${event.path}/cancellation`)).status).toBe(303);

  expect(await ticketStatusOf(confirmed)).toBe('refunded');
  expect(await ticketStatusOf(pending)).toBe('cancelled');
  const { status, html } = await browser.open('/my-tickets');
  expect(status).toBe(200);
  const refundedCard = cardOf(html, await codeOf(confirmed));
  expect(refundedCard).toContain('<span class="status">Estornado</span>');
  expect(refundedCard).toContain(eventCancelled);
  const cancelledCard = cardOf(html, await codeOf(pending));
  expect(cancelledCard).toContain('<span class="status">Cancelado</span>');
  expect(cancelledCard).toContain(eventCancelled);
  expect(cancelledCard).not.toContain('Pagamento em análise.');
  const declinedCard = cardOf(html, await codeOf(declined));
  expect(declinedCard).toContain('<span class="status">Recusado</span>');
  expect(declinedCard).toContain(paymentDeclined);
  expect(declinedCard).toContain(eventCancelled);
  expect(declinedCard.indexOf(paymentDeclined)).toBeLessThan(declinedCard.indexOf(eventCancelled));
  expect(html.split(paymentDeclined)).toHaveLength(2);
});

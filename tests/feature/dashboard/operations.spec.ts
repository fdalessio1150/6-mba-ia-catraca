import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import type { Browser } from '../../_shared/browser.js';
import { dashboardNumbers, noSales } from '../../_shared/dashboard.js';
import { eventFields, publishedEvent, startingIn, type TestEvent } from '../../_shared/events.js';
import { confirmedTicket, type Purchase, purchase, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';
import { purchaseOnShowcaseOk } from '../../_shared/showcase.js';

// The slow final stays pending for at least 3 s in the gates.
const slowCard = '4000000000000003';

/** Changes the capacity and the price of an event created with the other fields of `eventFields`. */
async function change(browser: Browser, event: TestEvent, chosen: Readonly<{ capacity: string; price: string }>) {
  const page = await browser.submit(event.path, { ...eventFields, ...chosen });
  expect(page.status).toBe(303);
}

describe('mudança de preço e de lotação (R03, R12)', () => {
  test('a receita soma o preço de cada compra, e as vagas seguem a lotação nova (M4)', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser, { capacity: '2', price: '100,00' });
    await confirmedTicket(event.id);
    await confirmedTicket(event.id);
    await change(browser, event, { capacity: '4', price: '150,00' });
    await confirmedTicket(event.id);

    const page = await browser.open(event.path);

    expect(dashboardNumbers(page)).toEqual({
      ...noSales,
      Confirmados: '3',
      'Vagas disponíveis': '1',
      Receita: 'R$ 350,00',
    });
  });

  test('o pendente comprado antes da mudança soma, quando confirmado, o preço antigo (M5)', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser, { capacity: '5', price: '100,00' });
    const since = Date.now();
    const { ticketId } = await purchaseOk(event.id, { card: slowCard });
    await change(browser, event, { capacity: '5', price: '150,00' });

    const whilePending = await browser.open(event.path);
    await waitForStatus(ticketId, 'confirmed', { since });
    const onceConfirmed = await browser.open(event.path);

    expect(dashboardNumbers(whilePending)).toEqual({ ...noSales, Pendentes: '1', 'Vagas disponíveis': '4' });
    expect(dashboardNumbers(onceConfirmed)).toEqual({
      ...noSales,
      Confirmados: '1',
      'Vagas disponíveis': '4',
      Receita: 'R$ 100,00',
    });
  });
});

test('as vendas da vitrine contam como as da API (M6)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '1234,50' });
  const participant = await signUpParticipant();
  const since = Date.now();
  const bought = await purchaseOnShowcaseOk(participant.browser, event.id);
  await waitForStatus(bought, 'confirmed', { since });
  await confirmedTicket(event.id);
  // Last, so that it is still pending when the page is opened.
  await purchaseOnShowcaseOk(participant.browser, event.id, slowCard);

  const page = await browser.open(event.path);

  expect(dashboardNumbers(page)).toEqual({
    ...noSales,
    Confirmados: '2',
    Pendentes: '1',
    'Vagas disponíveis': '2',
    Receita: 'R$ 2.469,00',
  });
});

test('o check-in conta já na página que responde a ele, e não muda os outros números (M7)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '100,00' });
  await confirmedTicket(event.id);
  const { code } = await confirmedTicket(event.id);
  const sold = { ...noSales, Confirmados: '2', 'Vagas disponíveis': '3', Receita: 'R$ 200,00' };
  expect(dashboardNumbers(await browser.open(event.path))).toEqual(sold);

  const checkIn = await browser.submit(`${event.path}/check-ins`, { code });
  expect(checkIn.status).toBe(303);
  const page = await browser.open(checkIn.location ?? '');

  expect(page.html).toContain('Entrada liberada');
  expect(dashboardNumbers(page)).toEqual({ ...sold, 'Check-ins': '1' });
});

test('no cancelado, só os estornados: nem o check-in, nem o pendente cancelado, nem as vagas contam (M8, A2, A4)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '50,00' });
  const { code } = await confirmedTicket(event.id);
  expect((await browser.submit(`${event.path}/check-ins`, { code })).status).toBe(303);
  await confirmedTicket(event.id);
  const declined = await purchaseOk(event.id, { card: '4000000000000002' });
  await waitForStatus(declined.ticketId, 'declined', { since: Date.now() });
  await purchaseOk(event.id, { card: slowCard });
  expect(dashboardNumbers(await browser.open(event.path))).toEqual({
    Confirmados: '2',
    Pendentes: '1',
    'Check-ins': '1',
    'Vagas disponíveis': '2',
    Receita: 'R$ 100,00',
    Estornados: '0',
  });

  const cancellation = await browser.submit(`${event.path}/cancellation`);
  expect(cancellation.status).toBe(303);
  const page = await browser.open(cancellation.location ?? '');

  expect(page.html).toContain('<span class="status">Cancelado</span>');
  expect(dashboardNumbers(page)).toEqual({ ...noSales, 'Vagas disponíveis': '0', Estornados: '2' });
});

test('no evento que já começou os números continuam, com as vagas que sobraram (M10, A3)', async () => {
  const { browser } = await logInOrganizer();
  const startsAt = Date.now() + 6000;
  const event = await publishedEvent(browser, { capacity: '5', price: '100,00', startsAt: startingIn(6) });
  await confirmedTicket(event.id);
  await sleep(Math.max(0, startsAt - Date.now()) + 1500);

  const page = await browser.open(event.path);

  expect(page.html).toContain('O evento já começou e não pode mais ser editado.');
  expect(dashboardNumbers(page)).toEqual({
    ...noSales,
    Confirmados: '1',
    'Vagas disponíveis': '4',
    Receita: 'R$ 100,00',
  });
});

test('30 compras ao mesmo tempo com lotação 5: 5 confirmados e nenhuma vaga (M11, R07)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '10,00' });
  const since = Date.now();

  const responses = await Promise.all(
    Array.from({ length: 30 }, (_, index) => purchase(event.id, { email: `carga${index}@example.com` })),
  );

  const accepted = responses.filter(({ status }) => status === 202).map(({ body }) => body as Purchase);
  expect(accepted).toHaveLength(5);
  expect(responses.filter(({ status }) => status === 409)).toHaveLength(25);
  await Promise.all(accepted.map(({ ticketId }) => waitForStatus(ticketId, 'confirmed', { since })));
  expect(dashboardNumbers(await browser.open(event.path))).toEqual({
    ...noSales,
    Confirmados: '5',
    'Vagas disponíveis': '0',
    Receita: 'R$ 50,00',
  });
});

import { expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { dashboardNumbers, noSales } from '../../_shared/dashboard.js';
import { createEvent, publishedEvent } from '../../_shared/events.js';
import { confirmedTicket, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';

test('rascunho: tudo zero, e as vagas são a lotação (M1, RN-06)', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser, { capacity: '5' });

  const page = await browser.open(path);

  expect(page.status).toBe(200);
  expect(dashboardNumbers(page)).toEqual({ ...noSales, 'Vagas disponíveis': '5' });
});

test('publicado sem vendas: tudo zero, mesmo com vendas noutro evento do organizador (M2, M9)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '1.000' });
  const other = await publishedEvent(browser, { capacity: '5', price: '100,00' });
  await confirmedTicket(other.id);

  const page = await browser.open(event.path);

  expect(page.status).toBe(200);
  expect(dashboardNumbers(page)).toEqual({ ...noSales, 'Vagas disponíveis': '1.000' });
  expect(dashboardNumbers(await browser.open(other.path))).toEqual({
    ...noSales,
    Confirmados: '1',
    'Vagas disponíveis': '4',
    Receita: 'R$ 100,00',
  });
});

test('vendas pela API: o pendente ocupa a vaga e não soma na receita; o recusado não conta em nada (M3)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '100,00' });
  await confirmedTicket(event.id);
  const declined = await purchaseOk(event.id, { card: '4000000000000002' });
  await waitForStatus(declined.ticketId, 'declined', { since: Date.now() });
  // Answered only after 3 s in the gates: still pending when the page is opened.
  await purchaseOk(event.id, { card: '4000000000000003' });

  const page = await browser.open(event.path);

  expect(dashboardNumbers(page)).toEqual({
    Confirmados: '1',
    Pendentes: '1',
    'Check-ins': '0',
    'Vagas disponíveis': '3',
    Receita: 'R$ 100,00',
    Estornados: '0',
  });
});

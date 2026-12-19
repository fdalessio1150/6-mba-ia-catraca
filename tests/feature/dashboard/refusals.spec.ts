import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { dashboardNumbers, noSales } from '../../_shared/dashboard.js';
import { createEvent, eventFields, publishedEvent } from '../../_shared/events.js';
import { confirmedTicket } from '../../_shared/partner-api.js';

/** The numbers of an event with 5 seats and two confirmed tickets of R$ 100,00. */
const twoSold = { ...noSales, Confirmados: '2', 'Vagas disponíveis': '3', Receita: 'R$ 200,00' };

async function eventWithTwoSold() {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { capacity: '5', price: '100,00' });
  await confirmedTicket(event.id);
  await confirmedTicket(event.id);
  return { browser, event };
}

describe('toda recusa na gestão traz o painel com os números do momento (M12, A6)', () => {
  test('edição com a lotação abaixo das ocupadas: a lotação e o preço recusados não entram na conta', async () => {
    const { browser, event } = await eventWithTwoSold();

    const page = await browser.submit(event.path, { ...eventFields, capacity: '1', price: '150,00' });

    expect(page.status).toBe(422);
    expect(page.html).toContain('A lotação não pode ser menor que 2');
    expect(dashboardNumbers(page)).toEqual(twoSold);
  });

  test('edição com um campo inválido', async () => {
    const { browser, event } = await eventWithTwoSold();

    const page = await browser.submit(event.path, { ...eventFields, capacity: '5', name: '' });

    expect(page.status).toBe(422);
    expect(page.html).toContain('id="name-error"');
    expect(dashboardNumbers(page)).toEqual(twoSold);
  });

  test('check-in de um código que não existe', async () => {
    const { browser, event } = await eventWithTwoSold();

    const page = await browser.submit(`${event.path}/check-ins`, { code: 'nenhum' });

    expect(page.status).toBe(422);
    expect(page.html).toContain('Ingresso inválido');
    expect(dashboardNumbers(page)).toEqual(twoSold);
  });

  test('exclusão de um publicado', async () => {
    const { browser, event } = await eventWithTwoSold();

    const page = await browser.submit(`${event.path}/deletion`);

    expect(page.status).toBe(422);
    expect(page.html).toContain('Evento publicado não pode ser excluído.');
    expect(dashboardNumbers(page)).toEqual(twoSold);
  });

  test('publicação de um cancelado', async () => {
    const { browser, event } = await eventWithTwoSold();
    expect((await browser.submit(`${event.path}/cancellation`)).status).toBe(303);

    const page = await browser.submit(`${event.path}/publication`);

    expect(page.status).toBe(422);
    expect(page.html).toContain('O evento foi cancelado e não pode mais ser alterado.');
    expect(dashboardNumbers(page)).toEqual({ ...noSales, 'Vagas disponíveis': '0', Estornados: '2' });
  });

  test('cancelamento de um rascunho', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser, { capacity: '5' });

    const page = await browser.submit(`${event.path}/cancellation`);

    expect(page.status).toBe(422);
    expect(page.html).toContain('Rascunho não se cancela');
    expect(dashboardNumbers(page)).toEqual({ ...noSales, 'Vagas disponíveis': '5' });
  });
});

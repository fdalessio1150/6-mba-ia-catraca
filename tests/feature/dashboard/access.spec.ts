import { expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser, type Page } from '../../_shared/browser.js';
import { dashboardNumbers, noSales } from '../../_shared/dashboard.js';
import { publishedEvent } from '../../_shared/events.js';
import { confirmedTicket } from '../../_shared/partner-api.js';

const name = 'Evento alheio';

/** The address of an event with a sale, whose owner does see the numbers: there is something to hide from the others. */
async function eventWithSale(): Promise<string> {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser, { name, capacity: '5', price: '123,45' });
  await confirmedTicket(event.id);
  expect(dashboardNumbers(await browser.open(event.path))).toEqual({
    ...noSales,
    Confirmados: '1',
    'Vagas disponíveis': '4',
    Receita: 'R$ 123,45',
  });
  return event.path;
}

/** The labels and the revenue are looked for in the whole page: the numbers could leak outside of the section. */
function expectNoNumbers(page: Page): void {
  expect(dashboardNumbers(page)).toBeUndefined();
  for (const text of [name, 'Painel', 'Confirmados', 'Vagas disponíveis', 'Receita', '123,45']) {
    expect(page.html).not.toContain(text);
  }
}

test('outro organizador: 404, sem o nome nem os números (M14, R13)', async () => {
  const path = await eventWithSale();
  const { browser } = await logInOrganizer();

  const page = await browser.open(path);

  expect(page.status).toBe(404);
  expect(page.html).toContain('Página não encontrada.');
  expectNoNumbers(page);
});

test('participante: 403 da área, sem o nome nem os números (M15)', async () => {
  const path = await eventWithSale();
  const { browser } = await signUpParticipant();

  const page = await browser.open(path);

  expect(page.status).toBe(403);
  expect(page.html).toContain('Esta área é só para organizadores.');
  expectNoNumbers(page);
});

test('visitante: vai para a entrada, sem o nome nem os números (M15)', async () => {
  const path = await eventWithSale();

  const page = await new Browser().open(path);

  expect(page.status).toBe(303);
  expect(page.location).toBe(`/login?next=${encodeURIComponent(path)}`);
  expectNoNumbers(page);
});

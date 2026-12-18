import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test, vi } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser } from '../../_shared/browser.js';
import { dashboardNumbers, type DashboardNumbers, noSales } from '../../_shared/dashboard.js';
import { publishedEvent, type TestEvent } from '../../_shared/events.js';
import { purchase } from '../../_shared/partner-api.js';

const rounds = 5;
const capacity = 30;
const buyers = 3;
const readers = 4;
// Confirmed, declined, which gives the seat back, and one that is still pending when the event is cancelled.
const cards = ['4000000000000001', '4000000000000002', '4000000000000003'];

type Round = { readonly readings: DashboardNumbers[]; cancelled: boolean; over: boolean };

/** Buys without a pause longer than 20 ms until the event is no longer on sale. Sold out is only a wait for a seat. */
async function buyUntilCancelled(event: TestEvent, round: Round): Promise<void> {
  for (let count = 0; !round.over; count++) {
    const { status, body } = await purchase(event.id, { card: cards[count % cards.length] ?? '' });
    if (status === 404) {
      expect(body).toEqual({ error: 'event_not_available' });
      return;
    }
    expect([202, 409]).toContain(status);
    await sleep(20);
  }
}

/** Opens the page without a pause, and one last time after the answer of the cancellation. */
async function readUntilCancelled(browser: Browser, event: TestEvent, round: Round): Promise<void> {
  let last = false;
  while (!last && !round.over) {
    last = round.cancelled;
    const page = await browser.open(event.path);
    expect(page.status).toBe(200);
    const numbers = dashboardNumbers(page);
    expect(numbers).toBeDefined();
    if (numbers !== undefined) {
      expectToAddUp(numbers);
      round.readings.push(numbers);
    }
  }
}

/** Waits for a confirmed ticket on the page, so that the cancellation has sales to change under the readers. */
async function cancelOnceSold(browser: Browser, event: TestEvent, round: Round): Promise<void> {
  await vi.waitFor(() => expect(round.readings.some(hasSales)).toBe(true), { timeout: 5000, interval: 10 });
  const page = await browser.submit(`${event.path}/cancellation`);
  expect(page.status).toBe(303);
  round.cancelled = true;
}

function hasSales(numbers: DashboardNumbers): boolean {
  return numbers.Confirmados !== '0';
}

function isOfCancelled(numbers: DashboardNumbers): boolean {
  return numbers.Estornados !== '0';
}

/** Either all of the moment before the cancellation, or all of the moment after it. The limits here need no separator. */
function expectToAddUp(numbers: DashboardNumbers): void {
  if (isOfCancelled(numbers)) {
    expect(numbers).toEqual({ ...noSales, 'Vagas disponíveis': '0', Estornados: numbers.Estornados });
    return;
  }
  const confirmed = Number(numbers.Confirmados);
  const pending = Number(numbers.Pendentes);
  expect(numbers).toEqual({
    ...noSales,
    Confirmados: String(confirmed),
    Pendentes: String(pending),
    'Vagas disponíveis': String(capacity - confirmed - pending),
    Receita: `R$ ${confirmed * 10},00`,
  });
}

test('a página aberta sem parar durante compras e o cancelamento: 5 rodadas, e em toda resposta a conta fecha (M13, A8)', async () => {
  const { browser } = await logInOrganizer();

  for (let count = 1; count <= rounds; count++) {
    const event = await publishedEvent(browser, { capacity: String(capacity), price: '10,00' });
    const round: Round = { readings: [], cancelled: false, over: false };

    try {
      await Promise.all([
        ...Array.from({ length: buyers }, () => buyUntilCancelled(event, round)),
        ...Array.from({ length: readers }, () => readUntilCancelled(browser, event, round)),
        cancelOnceSold(browser, event, round),
      ]);
    } finally {
      // One that failed must not leave the others running.
      round.over = true;
    }

    // Without both moments, the round would not have seen the change, and would prove nothing.
    expect(round.readings.some(hasSales), `rodada ${count}`).toBe(true);
    expect(round.readings.some(isOfCancelled), `rodada ${count}`).toBe(true);
  }
});

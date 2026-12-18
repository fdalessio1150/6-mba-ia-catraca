import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser, type Page } from '../../_shared/browser.js';
import { publishedEvent, type TestEvent } from '../../_shared/events.js';
import { availableSeatsOf, confirmedTicket, ticketStatusOf } from '../../_shared/partner-api.js';

const fields = { name: 'Evento alheio', venue: 'Local alheio', price: '123,45', capacity: '5' };

type Sale = Readonly<{ owner: Browser; event: TestEvent; ticketId: string }>;

/** A published event with a confirmed ticket, which a cancellation would refund. */
async function eventWithTicket(): Promise<Sale> {
  const { browser: owner } = await logInOrganizer();
  const event = await publishedEvent(owner, fields);
  const { ticketId } = await confirmedTicket(event.id);
  return { owner, event, ticketId };
}

/** Still published and on sale, with the ticket confirmed and its seat taken. */
async function expectNotCancelled({ owner, event, ticketId }: Sale): Promise<void> {
  expect(await ticketStatusOf(ticketId)).toBe('confirmed');
  expect(await availableSeatsOf(event.id)).toBe(4);
  const { status, html } = await owner.open(event.path);
  expect(status).toBe(200);
  expect(html).toContain('Publicado');
}

function expectNoEventData({ html }: Page): void {
  for (const text of [fields.name, fields.venue, fields.price]) {
    expect(html).not.toContain(text);
  }
}

describe('outro organizador: 404, sem nenhum dado, e nada muda (M21)', () => {
  test.each([
    ['abrir a confirmação', (browser: Browser, path: string) => browser.open(path)],
    ['enviar o cancelamento', (browser: Browser, path: string) => browser.submit(path)],
  ])('%s', async (_case, send) => {
    const sale = await eventWithTicket();
    const { browser } = await logInOrganizer();

    const page = await send(browser, `${sale.event.path}/cancellation`);

    expect(page.status).toBe(404);
    expect(page.html).toContain('Página não encontrada.');
    expectNoEventData(page);
    await expectNotCancelled(sale);
  });
});

describe('quem não é organizador não chega ao cancelamento, e nada muda (M22)', () => {
  test('participante: 403 da área, ao abrir e ao enviar', async () => {
    const sale = await eventWithTicket();
    const { browser } = await signUpParticipant();
    const path = `${sale.event.path}/cancellation`;

    for (const page of [await browser.open(path), await browser.submit(path)]) {
      expect(page.status).toBe(403);
      expect(page.html).toContain('Esta área é só para organizadores.');
      expectNoEventData(page);
    }
    await expectNotCancelled(sale);
  });

  test('visitante: vai para a entrada, que leva de volta à confirmação', async () => {
    const sale = await eventWithTicket();
    const visitor = new Browser();
    const path = `${sale.event.path}/cancellation`;

    const opened = await visitor.open(path);
    const sent = await visitor.submit(path);

    for (const page of [opened, sent]) {
      expect(page.status).toBe(303);
      expectNoEventData(page);
    }
    expect(opened.location).toBe(`/login?next=${encodeURIComponent(path)}`);
    expect(sent.location).toBe('/login');
    await expectNotCancelled(sale);
  });
});

test('o envio vindo de outro site, com a sessão do dono: 403, e nada muda (M23)', async () => {
  const sale = await eventWithTicket();

  const page = await sale.owner.submit(
    `${sale.event.path}/cancellation`,
    {},
    { origin: 'http://outro-site.example' },
  );

  expect(page.status).toBe(403);
  expect(page.html).toContain('Envio recusado: o formulário não veio de uma página da Catraca.');
  await expectNotCancelled(sale);
});

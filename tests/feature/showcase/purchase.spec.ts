import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { readLogs } from '../../../scripts/lib.mjs';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { createEvent, publishEvent, startingIn } from '../../_shared/events.js';
import { availableSeatsOf, purchaseOk } from '../../_shared/partner-api.js';
import { purchaseOnShowcase, purchaseOnShowcaseOk } from '../../_shared/showcase.js';
import { runningStack, webUrl } from '../../_shared/stack.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';
const cardMessage = 'Informe os 16 números do cartão.';
const noLongerOnSale = 'Este evento não está mais à venda.';

function unique(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}

/** The field of the card, the whole tag, or `undefined` if the page has none. */
function cardField(html: string): string | undefined {
  return /<input[^>]*name="cardNumber"[^>]*>/.exec(html)?.[0];
}

/** A published event of a new organizer, who is returned with it. */
async function eventOnSale(chosen: Parameters<typeof createEvent>[1] = {}) {
  const organizer = await logInOrganizer();
  const name = unique('Compra');
  const event = await createEvent(organizer.browser, { name, ...chosen });
  await publishEvent(organizer.browser, event);
  return { organizer, name, event };
}

type TicketRow = { id: string; event_id: string; status: string; account_id: string | null; buyer_email: string | null };

async function ticketsOf(accountId: string): Promise<TicketRow[]> {
  const { rows } = await database.query<TicketRow>(
    'select id, event_id, status, account_id, buyer_email from tickets where account_id = $1',
    [accountId],
  );
  return rows;
}

/** The lines of the log of the app with the message, about the ticket; polled, because the log comes a little later. */
async function purchaseLogs(ticketId: string): Promise<Record<string, unknown>[]> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const lines = (await readLogs(runningStack(), ['app']))
      .split('\n')
      .filter((line) => line.includes(ticketId) && line.includes('"msg":"ticket purchased"'));
    if (lines.length > 0) {
      return lines.map((line) => ({ ...(JSON.parse(line.slice(line.indexOf('{'))) as object), raw: line }));
    }
    await sleep(100);
  }
  return [];
}

describe('POST /events/{id}/purchases: cartão válido, com vaga (M10)', () => {
  test('grava o ingresso pendente da conta, com a cobrança, e vai para "Meus ingressos" com o ingresso; a vaga some também na API', async () => {
    const { event } = await eventOnSale({ capacity: '2' });
    const participant = await signUpParticipant();

    // The slow final stays pending for seconds in the gates.
    const page = await purchaseOnShowcase(participant.browser, event.id, '4000000000000003');

    expect(page.status).toBe(303);
    const ticketId = /^\/my-tickets\?ticket=(tkt_[\w-]{16})$/.exec(page.location ?? '')?.[1];
    expect(ticketId, page.location ?? '').toBeDefined();
    expect(await ticketsOf(participant.id)).toEqual([
      { id: ticketId, event_id: event.id, status: 'pending', account_id: participant.id, buyer_email: null },
    ]);
    const { rows } = await database.query('select 1 from charges where ticket_id = $1', [ticketId]);
    expect(rows).toHaveLength(1);
    expect(await availableSeatsOf(event.id)).toBe(1);
  });

  test('o log da compra tem o ingresso e o evento, e nada do cartão (A11)', async () => {
    const { event } = await eventOnSale();
    const { browser } = await signUpParticipant();
    const card = '4000000000000001';

    const ticketId = await purchaseOnShowcaseOk(browser, event.id, card);

    const logs = await purchaseLogs(ticketId);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ msg: 'ticket purchased', ticketId, eventId: event.id });
    expect(String(logs[0]?.['raw'])).not.toContain(card);
  });
});

describe('cartão inválido (M11)', () => {
  test.each([
    ['vazio', { cardNumber: '' }],
    ['curto', { cardNumber: '123' }],
    ['com 17 dígitos', { cardNumber: '40000000000000011' }],
    ['com espaços', { cardNumber: '4000 0000 0000 0001' }],
    ['com traços', { cardNumber: '4000-0000-0000-01' }],
    ['com letra', { cardNumber: '400000000000000a' }],
    ['enviado duas vezes', new URLSearchParams([['cardNumber', '4000000000000001'], ['cardNumber', '4000000000000001']])],
    ['ausente', { outro: '1' }],
    ['sem corpo', undefined],
  ])('%s: 422, a página do evento com a mensagem no campo, vazio, e nada gravado', async (_name, fields) => {
    const { name, event } = await eventOnSale({ capacity: '5' });
    const participant = await signUpParticipant();

    const page = await participant.browser.submit(`/events/${event.id}/purchases`, fields, {
      referer: `${webUrl()}/events/${event.id}`,
    });

    expect(page.status).toBe(422);
    expect(page.html).toContain(name);
    expect(page.html).toContain('Bar do Porto');
    expect(page.html).toContain(cardMessage);
    const field = cardField(page.html);
    expect(field).toBeDefined();
    expect(field).not.toContain('value=');
    expect(field).toContain('aria-invalid="true"');
    expect(page.html).toContain(`<form method="post" action="/events/${event.id}/purchases"`);
    expect(await ticketsOf(participant.id)).toEqual([]);
    expect(await availableSeatsOf(event.id)).toBe(5);
  });
});

describe('o evento não está mais à venda (M12)', () => {
  test('começou, rascunho, inexistente e id mal formado, com o cartão válido ou não: 404, sem nenhum dado do evento', async () => {
    const { browser: organizer } = await logInOrganizer();
    const draftName = unique('Rascunho');
    const draft = await createEvent(organizer, { name: draftName });
    const startedName = unique('Começou');
    const started = await createEvent(organizer, { name: startedName, startsAt: startingIn(2) });
    await publishEvent(organizer, started);
    await sleep(2500);
    const participant = await signUpParticipant();

    for (const id of [started.id, draft.id, 'evt_naoexiste0000000', '%E2%9C%93', 'evt_%00']) {
      for (const card of ['4000000000000001', '123']) {
        const page = await purchaseOnShowcase(participant.browser, id, card);

        expect(page.status, `${id} ${card}`).toBe(404);
        expect(page.html).toContain(noLongerOnSale);
        expect(page.html).not.toContain(draftName);
        expect(page.html).not.toContain(startedName);
        expect(page.html).not.toContain('Bar do Porto');
        expect(page.html).not.toContain(cardMessage);
      }
    }
    expect(await ticketsOf(participant.id)).toEqual([]);
  });
});

describe('esgotado no envio (M13)', () => {
  test('ocupadas = lotação, com o cartão válido ou não: 422, a página com "Ingressos esgotados", sem o campo, e nada gravado', async () => {
    const { name, event } = await eventOnSale({ capacity: '1' });
    const participant = await signUpParticipant();
    // The slow final stays pending for seconds in the gates.
    await purchaseOk(event.id, { card: '4000000000000003' });

    for (const card of ['4000000000000001', '123']) {
      const page = await purchaseOnShowcase(participant.browser, event.id, card);

      expect(page.status, card).toBe(422);
      expect(page.html).toContain(name);
      expect(page.html).toContain('Ingressos esgotados');
      expect(cardField(page.html)).toBeUndefined();
      expect(page.html).not.toContain(cardMessage);
    }
    expect(await ticketsOf(participant.id)).toEqual([]);
  });
});

describe('sem sessão (M14)', () => {
  test('visitante, sessão encerrada e sessão inventada: 303 para a entrada, que volta à página do evento, e nada gravado', async () => {
    const { event } = await eventOnSale({ capacity: '5' });
    const ended = await signUpParticipant();
    await ended.browser.submit('/logout');
    const invented = new Browser();
    invented.setCookie(sessionCookie, 'inventado');

    for (const browser of [new Browser(), ended.browser, invented]) {
      const page = await purchaseOnShowcase(browser, event.id);

      expect(page.status).toBe(303);
      expect(page.location).toBe(`/login?next=%2Fevents%2F${event.id}`);
    }
    expect(await ticketsOf(ended.id)).toEqual([]);
    expect(await availableSeatsOf(event.id)).toBe(5);
  });
});

describe('organizador (M15)', () => {
  test('dono do evento ou não: 403, "Esta área é só para participantes.", e nada gravado', async () => {
    const { organizer, event } = await eventOnSale({ capacity: '5' });
    const other = await logInOrganizer();

    for (const browser of [organizer.browser, other.browser]) {
      const page = await purchaseOnShowcase(browser, event.id);

      expect(page.status).toBe(403);
      expect(page.html).toContain('Esta área é só para participantes.');
    }
    expect(await availableSeatsOf(event.id)).toBe(5);
  });
});

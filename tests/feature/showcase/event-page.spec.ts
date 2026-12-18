import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createEvent, publishEvent, startingIn } from '../../_shared/events.js';
import { purchaseOk } from '../../_shared/partner-api.js';

function unique(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}

/** The field of the card, the whole tag, or `undefined` if the page has none. */
function cardField(html: string): string | undefined {
  return /<input[^>]*name="cardNumber"[^>]*>/.exec(html)?.[0];
}

/** Every link to the log in or to the sign up, the ones of the header included. */
function accountLinks(html: string): string[] {
  return [...html.matchAll(/href="(\/(?:login|signup)[^"]*)"/g)].map(([, href = '']) => href);
}

/** A published event of a new organizer, who is returned with it. */
async function eventOnSale(chosen: Parameters<typeof createEvent>[1] = {}) {
  const organizer = await logInOrganizer();
  const name = unique('Show');
  const event = await createEvent(organizer.browser, { name, ...chosen });
  await publishEvent(organizer.browser, event);
  return { organizer, name, event };
}

describe('GET /events/{id}: o evento à venda, com vaga', () => {
  test('participante: os dados, o campo do cartão e "Comprar", num formulário que envia a compra (M5)', async () => {
    const { name, event } = await eventOnSale({ startsAt: '2099-01-31T21:00', price: '100,00' });
    const { browser } = await signUpParticipant();

    const page = await browser.open(`/events/${event.id}`);

    expect(page.status).toBe(200);
    expect(page.html).toContain(name);
    expect(page.html).toContain('31/01/2099 às 21:00');
    expect(page.html).toContain('Bar do Porto');
    expect(page.html).toContain('R$ 100,00');
    expect(page.html).toContain(`<form method="post" action="/events/${event.id}/purchases"`);
    const field = cardField(page.html);
    for (const attribute of [
      'pattern="\\d{16}"',
      'maxlength="16"',
      'required',
      'inputmode="numeric"',
      'autocomplete="cc-number"',
    ]) {
      expect(field).toContain(attribute);
    }
    expect(field).not.toContain('value=');
    expect(page.html).toMatch(/<button[^>]*type="submit"[^>]*>Comprar<\/button>/);
    // The mask of the card and the button disabled on sending (A8, A9).
    expect(page.html).toContain('<script type="module" src="/assets/purchase-form.js"></script>');
    expect(page.html).not.toContain('Para comprar, entre ou crie uma conta.');
    expect(page.html).not.toContain('Só participantes compram ingressos.');
  });

  test('visitante: os dados e o convite para entrar, sem o campo; todo link de entrada leva de volta ao evento (M6)', async () => {
    const { name, event } = await eventOnSale();
    const next = `?next=%2Fevents%2F${event.id}`;

    const page = await new Browser().open(`/events/${event.id}`);

    expect(page.status).toBe(200);
    expect(page.html).toContain(name);
    expect(page.html).toContain('Bar do Porto');
    expect(page.html).toContain('Para comprar, entre ou crie uma conta.');
    expect(cardField(page.html)).toBeUndefined();
    const links = accountLinks(page.html);
    // The two of the header and the two of the invitation.
    expect(links).toHaveLength(4);
    expect(new Set(links)).toEqual(new Set([`/login${next}`, `/signup${next}`]));
  });

  test('organizador, dono do evento ou não: os dados e "Só participantes compram ingressos.", sem o campo (M7)', async () => {
    const { organizer, name, event } = await eventOnSale();
    const other = await logInOrganizer();

    for (const browser of [organizer.browser, other.browser]) {
      const page = await browser.open(`/events/${event.id}`);

      expect(page.status).toBe(200);
      expect(page.html).toContain(name);
      expect(page.html).toContain('Só participantes compram ingressos.');
      expect(cardField(page.html)).toBeUndefined();
    }
  });
});

describe('GET /events/{id}: esgotado (M4)', () => {
  test('com a vaga ocupada por um pendente da API, "Ingressos esgotados" para qualquer um, sem o campo', async () => {
    const { organizer, name, event } = await eventOnSale({ capacity: '1' });
    // The slow final stays pending for seconds in the gates.
    await purchaseOk(event.id, { card: '4000000000000003' });
    const { browser } = await signUpParticipant();

    for (const viewer of [browser, new Browser(), organizer.browser]) {
      const page = await viewer.open(`/events/${event.id}`);

      expect(page.status).toBe(200);
      expect(page.html).toContain(name);
      expect(page.html).toContain('Ingressos esgotados');
      expect(cardField(page.html)).toBeUndefined();
      expect(page.html).not.toContain('Para comprar, entre ou crie uma conta.');
      expect(page.html).not.toContain('Só participantes compram ingressos.');
    }
  });
});

describe('GET /events/{id}: fora da venda (M8)', () => {
  test('rascunho, publicado que já começou, inexistente e id mal formado: 404, sem nenhum dado do evento', async () => {
    const { browser: organizer } = await logInOrganizer();
    const draftName = unique('Rascunho');
    const draft = await createEvent(organizer, { name: draftName });
    const startedName = unique('Começou');
    const started = await createEvent(organizer, { name: startedName, startsAt: startingIn(2) });
    await publishEvent(organizer, started);
    await sleep(2500);
    const { browser: participant } = await signUpParticipant();

    for (const id of [draft.id, started.id, 'evt_naoexiste0000000', '%E2%9C%93', 'evt_%00']) {
      for (const viewer of [participant, new Browser()]) {
        const page = await viewer.open(`/events/${id}`);

        expect(page.status, id).toBe(404);
        expect(page.html).toContain('Este evento não está à venda.');
        expect(page.html).not.toContain(draftName);
        expect(page.html).not.toContain(startedName);
        expect(page.html).not.toContain('Bar do Porto');
      }
    }
  });
});

describe('entrar ou criar conta pelo link da página (M9)', () => {
  test('a entrada volta à página do evento, que passa a mostrar o campo', async () => {
    const { event } = await eventOnSale();
    const { email, password } = await signUpParticipant();
    const browser = new Browser();
    const logIn = accountLinks((await browser.open(`/events/${event.id}`)).html).find((href) => href.startsWith('/login'));
    const next = new URLSearchParams(logIn?.split('?')[1]).get('next') ?? '';

    const page = await browser.submit('/login', { email, password, next });

    expect(page.status).toBe(303);
    expect(page.location).toBe(`/events/${event.id}`);
    expect(cardField((await browser.open(`/events/${event.id}`)).html)).toBeDefined();
  });

  test('o cadastro também volta', async () => {
    const { event } = await eventOnSale();

    const { browser, page } = await signUpParticipant({ next: `/events/${event.id}` });

    expect(page.status).toBe(303);
    expect(page.location).toBe(`/events/${event.id}`);
    expect(cardField((await browser.open(`/events/${event.id}`)).html)).toBeDefined();
  });
});

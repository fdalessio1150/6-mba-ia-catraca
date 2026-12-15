import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createEvent, publishEvent, startingIn } from '../../_shared/events.js';
import { purchaseOk, waitForStatus } from '../../_shared/partner-api.js';

/** The card of an event in the showcase, or `undefined` if it is not there. */
function cardOf(html: string, eventId: string): string | undefined {
  return html.split('<li>').find((card) => card.includes(`href="/events/${eventId}"`));
}

function unique(name: string): string {
  return `${name} ${randomUUID().slice(0, 8)}`;
}

describe('GET / (M1, M2, M4)', () => {
  test('publicados de qualquer organizador, com nome (link), data, local e preço, do início mais próximo ao mais distante, para visitante e logado', async () => {
    const [one, other] = [await logInOrganizer(), await logInOrganizer()];
    const [farName, nearName] = [unique('Depois'), unique('Antes')];
    const far = await createEvent(one.browser, { name: farName, startsAt: '2099-01-31T21:00', price: '100,00' });
    const near = await createEvent(other.browser, { name: nearName, startsAt: '2098-06-01T21:00', price: '80,50' });
    await publishEvent(one.browser, far);
    await publishEvent(other.browser, near);

    for (const browser of [new Browser(), one.browser]) {
      const page = await browser.open('/');

      expect(page.status).toBe(200);
      expect(page.html).not.toContain('Nenhum evento à venda no momento.');
      expect(page.html.indexOf(nearName)).toBeGreaterThan(-1);
      expect(page.html.indexOf(nearName)).toBeLessThan(page.html.indexOf(farName));
      const farCard = cardOf(page.html, far.id);
      expect(farCard).toContain(`<a href="/events/${far.id}">${farName}</a>`);
      expect(farCard).toContain('31/01/2099 às 21:00');
      expect(farCard).toContain('Bar do Porto');
      expect(farCard).toContain('R$ 100,00');
      const nearCard = cardOf(page.html, near.id);
      expect(nearCard).toContain(`<a href="/events/${near.id}">${nearName}</a>`);
      expect(nearCard).toContain('01/06/2098 às 21:00');
      expect(nearCard).toContain('R$ 80,50');
    }
  });

  test('o rascunho não aparece', async () => {
    const { browser } = await logInOrganizer();
    const name = unique('Rascunho');
    const draft = await createEvent(browser, { name });

    const page = await new Browser().open('/');

    expect(page.status).toBe(200);
    expect(page.html).not.toContain(name);
    expect(cardOf(page.html, draft.id)).toBeUndefined();
  });

  test('o publicado que já começou sai da vitrine (RN-05)', async () => {
    const { browser } = await logInOrganizer();
    const name = unique('Começa');
    const event = await createEvent(browser, { name, startsAt: startingIn(2) });
    await publishEvent(browser, event);
    expect((await new Browser().open('/')).html).toContain(name);

    await sleep(2500);

    const page = await new Browser().open('/');
    expect(page.status).toBe(200);
    expect(page.html).not.toContain(name);
  });

  test('com as vagas ocupadas por um pendente e um confirmado, o evento continua, com "Ingressos esgotados"', async () => {
    const { browser } = await logInOrganizer();
    const full = await createEvent(browser, { name: unique('Esgota'), capacity: '2' });
    const free = await createEvent(browser, { name: unique('Sobra'), capacity: '2' });
    await publishEvent(browser, full);
    await publishEvent(browser, free);
    const since = Date.now();
    const confirmed = await purchaseOk(full.id, { card: '4000000000000001' });
    await waitForStatus(confirmed.ticketId, 'confirmed', { since });
    // The slow final stays pending for seconds in the gates.
    await purchaseOk(full.id, { card: '4000000000000003' });
    await purchaseOk(free.id, { card: '4000000000000003' });

    const page = await new Browser().open('/');

    expect(page.status).toBe(200);
    expect(cardOf(page.html, full.id)).toContain('Ingressos esgotados');
    expect(cardOf(page.html, free.id)).toBeDefined();
    expect(cardOf(page.html, free.id)).not.toContain('Ingressos esgotados');
  });
});

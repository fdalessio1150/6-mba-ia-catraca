import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser } from '../../_shared/browser.js';
import { cancelledEvent, eventFields, startingIn } from '../../_shared/events.js';
import { availableSeatsOf } from '../../_shared/partner-api.js';

const message = 'O evento foi cancelado e não pode mais ser alterado.';
const started = 'O evento já começou e não pode mais ser editado.';
const edited = { ...eventFields, name: 'Outro nome', capacity: '80' };
const operations: [string, string, Readonly<Record<string, string>>][] = [
  ['editar, com campos válidos', '', edited],
  ['editar, com outra data e outro local', '', { ...edited, startsAt: '2099-02-01T21:00', venue: 'Casa Nova' }],
  ['editar, com campos inválidos', '', { name: '', startsAt: 'x', venue: '', capacity: '0', price: '0' }],
  ['editar e publicar', '', { ...edited, intent: 'publish' }],
  ['publicar', '/publication', {}],
  ['excluir', '/deletion', {}],
];

/** The event is still cancelled, with the data it was created with. */
async function expectUnchanged(browser: Browser, path: string, startsAt = '31/01/2099 às 21:00'): Promise<void> {
  const { status, html } = await browser.open(path);
  expect(status).toBe(200);
  for (const text of [
    `<h1>${eventFields.name}</h1>`,
    '<span class="status">Cancelado</span>',
    startsAt,
    'Bar do Porto',
    '<dd>50</dd>',
    'R$ 100,00',
  ]) {
    expect(html).toContain(text);
  }
}

test('a gestão do cancelado mostra a mensagem no lugar do formulário, sem publicar, excluir nem cancelar (M15)', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await cancelledEvent(browser);

  const { html } = await browser.open(path);

  await expectUnchanged(browser, path);
  expect(html).toContain(message);
  expect(html).not.toContain(`action="${path}"`);
  for (const operation of ['publication', 'deletion', 'cancellation']) {
    expect(html).not.toContain(`${path}/${operation}`);
  }
  expect(html).not.toContain('value="publish"');
});

describe('o envio direto ao cancelado é recusado: 422, só com a mensagem do cancelado, e nada muda (M16)', () => {
  test.each(operations)('%s', async (_case, operation, fields) => {
    const { browser } = await logInOrganizer();
    const { id, path } = await cancelledEvent(browser);

    const page = await browser.submit(`${path}${operation}`, fields);

    expect(page.status).toBe(422);
    const [top = ''] = page.html.split('<h1>');
    expect(top).toContain(`<p class="error" role="alert">${message}</p>`);
    // The message at the top and the one in place of the form: no other refusal, nor of a field.
    expect(page.html.match(/class="error"[^>]*>[^<]*/g)?.filter((error) => !error.endsWith(message))).toEqual([]);
    expect(page.html).not.toContain('Outro nome');
    await expectUnchanged(browser, path);
    expect(await availableSeatsOf(id)).toBeUndefined();
  });

  test('depois do início, a mensagem continua a do cancelado, e não a do que já começou', async () => {
    const { browser } = await logInOrganizer();
    const startsAt = Date.now() + 3000;
    const { path } = await cancelledEvent(browser, { startsAt: startingIn(3) });
    await sleep(Math.max(0, startsAt - Date.now()) + 1500);

    const pages = [await browser.open(path)];
    for (const [, operation, fields] of operations) {
      const page = await browser.submit(`${path}${operation}`, fields);
      expect(page.status).toBe(422);
      pages.push(page);
    }

    for (const { html } of pages) {
      expect(html).toContain(message);
      expect(html).not.toContain(started);
      expect(html).toContain('<span class="status">Cancelado</span>');
    }
  });
});

test.each(['publication', 'deletion'])('abrir a confirmação de %s do cancelado leva à gestão (A7)', async (operation) => {
  const { browser } = await logInOrganizer();
  const { path } = await cancelledEvent(browser);

  const page = await browser.open(`${path}/${operation}`);

  expect(page.status).toBe(303);
  expect(page.location).toBe(path);
});

test('"Meus eventos" continua mostrando o cancelado, com "Cancelado" (M18)', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await cancelledEvent(browser);

  const { status, html } = await browser.open('/organizer/events');

  expect(status).toBe(200);
  const card = html.slice(html.indexOf(`<a href="${path}">${eventFields.name}</a>`), html.lastIndexOf('</li>'));
  expect(card).toContain('<span class="status">Cancelado</span>');
});

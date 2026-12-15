import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createEvent, eventFields, startingIn } from '../../_shared/events.js';

const lockedError = '<p class="error" role="alert">Para mudar a data ou o local, cancele este evento e crie outro.</p>';
const started = 'O evento já começou e não pode mais ser editado.';
const fieldMessages = [
  'Informe o nome do evento.',
  'Informe a data e a hora de início.',
  'Informe o local do evento.',
  'A lotação precisa ser um número inteiro, de 1 a 1.000.000.',
  'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.',
  'A data de início precisa estar no futuro.',
];

const kept = { name: 'Jazz no Cais', capacity: '80', price: '150,00' };

/** The saved data at the top of the management page, before the edit form. */
function savedData({ html }: Page): string {
  const start = html.indexOf('<main');
  const end = html.indexOf('<h2>Editar evento</h2>');
  if (start === -1 || end === -1) {
    throw new Error(`Not a management page:\n${html}`);
  }
  return html.slice(start, end);
}

/** A new event of the organizer of `browser`, already published. */
async function publishedEvent(browser: Browser, startsAt = eventFields.startsAt): Promise<string> {
  const { path } = await createEvent(browser, { startsAt });
  const page = await browser.submit(`${path}/publication`);
  if (page.status !== 303) {
    throw new Error(`The event was not published: ${page.status}\n${page.html}`);
  }
  return path;
}

async function expectUnchanged(browser: Browser, path: string, startsAt = '31/01/2099 às 21:00'): Promise<void> {
  const saved = savedData(await browser.open(path));
  for (const text of [eventFields.name, 'Publicado', startsAt, 'Bar do Porto', '<dd>50</dd>', 'R$ 100,00']) {
    expect(saved).toContain(text);
  }
}

describe('publicado: nome, lotação e preço mudam, e ele continua publicado', () => {
  test.each<[string, Readonly<Record<string, string>>]>([
    ['com a mesma data e o mesmo local', { ...eventFields, ...kept }],
    ['sem data e local', kept],
  ])('%s', async (_case, fields) => {
    const { browser } = await logInOrganizer();
    const path = await publishedEvent(browser);

    const page = await browser.submit(path, fields);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${path}?notice=saved`);
    const saved = savedData(await browser.open(path));
    for (const text of ['Jazz no Cais', 'Publicado', '31/01/2099 às 21:00', 'Bar do Porto', '<dd>80</dd>', 'R$ 150,00']) {
      expect(saved).toContain(text);
    }
  });

  test('salvo em duas abas, uma depois da outra: ficam todos os campos da última', async () => {
    const { browser } = await logInOrganizer();
    const path = await publishedEvent(browser);
    const second = { name: 'Segunda aba', capacity: '30', price: '20,00' };

    const pages = [await browser.submit(path, kept), await browser.submit(path, second)];

    expect(pages.map(({ status }) => status)).toEqual([303, 303]);
    const saved = savedData(await browser.open(path));
    for (const text of ['Segunda aba', '<dd>30</dd>', 'R$ 20,00']) {
      expect(saved).toContain(text);
    }
  });
});

describe('publicado que não começou: outra data ou outro local recusam o envio inteiro', () => {
  test.each<[string, Readonly<Record<string, string>>]>([
    ['outra data', { startsAt: '2099-02-01T21:00' }],
    ['outro local', { venue: 'Casa Nova' }],
    ['data no passado', { startsAt: startingIn(-86_400) }],
    ['data mal formada, com campos inválidos', { startsAt: '31/01/2099', name: '', capacity: '0', price: '0' }],
  ])('%s: 422, só com a recusa de data e local; nada muda', async (_case, changed) => {
    const { browser } = await logInOrganizer();
    const path = await publishedEvent(browser);

    const page = await browser.submit(path, { ...eventFields, ...kept, ...changed });

    expect(page.status).toBe(422);
    expect(page.html).toContain(lockedError);
    for (const message of fieldMessages) {
      expect(page.html).not.toContain(message);
    }
    expect(savedData(page)).toContain('Publicado');
    await expectUnchanged(browser, path);
  });

  test('a aba antiga do rascunho, enviada depois da publicação: com a mesma data e o mesmo local, salva', async () => {
    const { browser } = await logInOrganizer();
    const path = await publishedEvent(browser);

    const page = await browser.submit(path, { ...eventFields, ...kept, intent: 'publish' });

    expect(page.status).toBe(303);
    expect(savedData(await browser.open(path))).toContain('R$ 150,00');
  });
});

test('publicado que não começou, com campo inválido: 422 com as mensagens de nome, lotação e preço; nada muda', async () => {
  const { browser } = await logInOrganizer();
  const path = await publishedEvent(browser);

  const page = await browser.submit(path, { name: '', capacity: '10,5', price: '0' });

  expect(page.status).toBe(422);
  for (const message of [fieldMessages[0], fieldMessages[3], fieldMessages[4]]) {
    expect(page.html).toContain(message);
  }
  expect(page.html).not.toContain(lockedError);
  expect(page.html).toContain('Para mudar a data ou o local, cancele este evento e crie outro.');
  await expectUnchanged(browser, path);
});

describe('publicado que já começou', () => {
  test('nenhum envio passa, com campos válidos ou não, com a data ou sem ela; a página mostra a recusa no lugar do formulário', async () => {
    const { browser } = await logInOrganizer();
    const startsAt = startingIn(3);
    const path = await publishedEvent(browser, startsAt);
    const shown = /\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/.exec(savedData(await browser.open(path)))?.[0] ?? '';
    expect(shown).not.toBe('');
    await sleep(4000);

    const pages = [
      await browser.submit(path, kept),
      await browser.submit(path, { ...eventFields, ...kept, startsAt }),
      await browser.submit(path, { name: eventFields.name, startsAt: startingIn(-2), venue: 'Bar do Porto', capacity: '0', price: '0' }),
    ];

    for (const page of pages) {
      expect(page.status).toBe(422);
      expect(page.html).toContain(started);
      for (const message of fieldMessages) {
        expect(page.html).not.toContain(message);
      }
      expect(page.html).not.toContain(`<form method="post" action="${path}">`);
    }
    const opened = await browser.open(path);
    expect(opened.status).toBe(200);
    expect(opened.html).toContain(started);
    expect(opened.html).not.toContain(`<form method="post" action="${path}">`);
    await expectUnchanged(browser, path, shown);
  });

  test('o rascunho cuja data passou continua com o formulário', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { startsAt: startingIn(2) });
    await sleep(3000);

    const { html } = await browser.open(path);

    expect(html).not.toContain(started);
    expect(html).toContain(`<form method="post" action="${path}">`);
  });
});

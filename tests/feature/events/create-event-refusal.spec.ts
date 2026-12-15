import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser } from '../../_shared/browser.js';
import { createEvent, eventFields, type EventFields, startingIn } from '../../_shared/events.js';

const messages = {
  name: 'Informe o nome do evento.',
  startsAt: 'Informe a data e a hora de início.',
  venue: 'Informe o local do evento.',
  capacity: 'A lotação precisa ser um número inteiro, de 1 a 1.000.000.',
  price: 'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.',
};
const startInPast = 'A data de início precisa estar no futuro.';

/** The messages of the page, in the order of the fields. */
function shownMessages(html: string): string[] {
  return [...Object.values(messages), startInPast].filter((message) => html.includes(message));
}

/** The organizer of each test is new, so any event in the list is the refused one. */
async function expectNoEvent(browser: Browser): Promise<void> {
  expect((await browser.open('/organizer/events')).html).toContain('Você ainda não criou nenhum evento.');
}

describe('campo inválido: 422, só com a mensagem dele, e nada é gravado', () => {
  test.each<[keyof EventFields, string[]]>([
    ['name', ['', '  ', 'n'.repeat(101), '😀'.repeat(101), 'Ja\0zz', 'Jazz\nno Porto', '\u200b', '\u200b\u2060']],
    ['startsAt', ['', 'amanhã', '2099-02-31T21:00', '2099-01-31']],
    ['venue', ['', '  ', 'v'.repeat(201), '😀'.repeat(201), 'Ba\0r', '\u200b', '\u200b\u2060']],
    ['capacity', ['', '0', '-1', '10,5', '10.5', '1e3', 'abc', '1.000.001']],
    ['price', ['', '0', '0,00', '-5', '10,999', '10.50', 'abc', '1.000.000,01']],
  ])('%s', async (field, refused) => {
    const { browser } = await logInOrganizer();

    for (const text of refused) {
      const page = await browser.submit('/organizer/events', { ...eventFields, [field]: text });

      expect(page.status, text).toBe(422);
      expect(shownMessages(page.html), text).toEqual([messages[field]]);
    }
    await expectNoEvent(browser);
  });
});

test.each([
  ['ontem', -86_400],
  ['há um minuto', -60],
])('data de início no passado, %s: 422, com a mensagem dela, e nada é gravado', async (_case, seconds) => {
  const { browser } = await logInOrganizer();

  const page = await browser.submit('/organizer/events', { ...eventFields, startsAt: startingIn(seconds) });

  expect(page.status).toBe(422);
  expect(shownMessages(page.html)).toEqual([startInPast]);
  await expectNoEvent(browser);
});

test('todas as mensagens de uma vez, inclusive a da data no passado', async () => {
  const { browser } = await logInOrganizer();
  const invalid = { name: '', startsAt: startingIn(-60), venue: '', capacity: '0', price: '0' };

  const page = await browser.submit('/organizer/events', invalid);

  expect(page.status).toBe(422);
  expect(shownMessages(page.html)).toEqual([
    messages.name,
    messages.venue,
    messages.capacity,
    messages.price,
    startInPast,
  ]);
  await expectNoEvent(browser);
});

test.each([
  ['ausentes', []],
  ['repetidos', [...Object.entries(eventFields), ...Object.entries(eventFields)]],
])('campos %s: a mensagem de cada um, e nada é gravado', async (_case, fields) => {
  const { browser } = await logInOrganizer();

  const page = await browser.submit('/organizer/events', new URLSearchParams(fields));

  expect(page.status).toBe(422);
  expect(shownMessages(page.html)).toEqual(Object.values(messages));
  await expectNoEvent(browser);
});

test('o formulário recusado volta com o que foi digitado, e o foco no primeiro campo inválido', async () => {
  const { browser } = await logInOrganizer();
  const typed = { name: ' Jazz ', startsAt: '2099-01-31T21:00', venue: 'Sala 1', capacity: '10,5', price: '10.50' };

  const { html } = await browser.submit('/organizer/events', typed);

  expect(html).toContain('<form method="post" action="/organizer/events">');
  for (const [field, text] of Object.entries(typed)) {
    expect(html).toMatch(new RegExp(`<input id="${field}" [^>]*value="${text}"`));
  }
  expect(html.match(/<input id="\w+" [^>]*aria-invalid="true"/g)).toHaveLength(2);
  expect(html.match(/ autofocus/g)).toHaveLength(1);
  expect(html).toMatch(/<input id="capacity" [^>]* autofocus/);
});

test('nome e local com HTML aparecem como texto na lista, na gestão e no formulário', async () => {
  const { browser } = await logInOrganizer();
  const html = { name: '"><b>Show</b>', venue: '"><i>Sala</i>' };

  const { path } = await createEvent(browser, html);
  const pages = [
    await browser.open('/organizer/events'),
    await browser.open(path),
    await browser.submit('/organizer/events', { ...eventFields, ...html, price: '0' }),
  ];

  for (const page of pages) {
    expect(page.html).toContain('&#34;&gt;&lt;b&gt;Show&lt;/b&gt;');
    expect(page.html).toContain('&#34;&gt;&lt;i&gt;Sala&lt;/i&gt;');
    expect(page.html).not.toContain('<b>Show');
    expect(page.html).not.toContain('<i>Sala');
  }
});

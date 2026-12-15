import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createEvent, eventFields, startingIn } from '../../_shared/events.js';

const messages = {
  name: 'Informe o nome do evento.',
  startsAt: 'Informe a data e a hora de início.',
  venue: 'Informe o local do evento.',
  capacity: 'A lotação precisa ser um número inteiro, de 1 a 1.000.000.',
  price: 'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.',
};
const startInPast = 'A data de início precisa estar no futuro.';

const changed = { name: 'Jazz no Cais', startsAt: '2099-02-01T20:30', venue: 'Casa Nova', capacity: '80', price: '150,00' };

/** The saved data at the top of the management page, before the edit form. */
function savedData({ html }: Page): string {
  const start = html.indexOf('<main');
  const end = html.indexOf('<h2>Editar evento</h2>');
  if (start === -1 || end === -1) {
    throw new Error(`Not a management page:\n${html}`);
  }
  return html.slice(start, end);
}

function expectSaved(page: Page, name: string, texts: readonly string[]): void {
  const saved = savedData(page);
  expect(page.html).toContain(`<title>${name} · Catraca</title>`);
  expect(saved).toContain(`<h1>${name}</h1>`);
  for (const text of texts) {
    expect(saved).toContain(text);
  }
}

async function expectUnchanged(browser: Browser, path: string): Promise<void> {
  expectSaved(await browser.open(path), eventFields.name, [
    'Rascunho',
    '31/01/2099 às 21:00',
    'Bar do Porto',
    '<dd>50</dd>',
    'R$ 100,00',
  ]);
}

describe('a página de gestão traz o formulário de edição', () => {
  test('preenchido com os dados salvos, enviado ao endereço da página, e com a máscara do preço', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { capacity: '1.000', price: '1.234,5' });

    const { html } = await browser.open(path);

    expect(html).toContain(`<form method="post" action="${path}">`);
    for (const [field, value] of Object.entries({ ...eventFields, capacity: '1.000', price: '1.234,50' })) {
      expect(html).toMatch(new RegExp(`name="${field}"[^>]* value="${value}"`));
    }
    expect(html).toContain('<button class="primary" type="submit">Salvar alterações</button>');
    expect(html).toContain('<script type="module" src="/assets/price-field.js"></script>');
  });

  test('enviado sem mudar nada, o evento continua igual, inclusive os segundos da data', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { startsAt: '2099-01-31T21:00:07' });
    const before = await browser.open(path);
    const typed = Object.fromEntries(
      Object.keys(eventFields).map((field) => {
        const value = new RegExp(`name="${field}"[^>]* value="([^"]*)"`).exec(before.html)?.[1];
        return [field, value ?? ''];
      }),
    );

    const page = await browser.submit(path, typed);

    expect(page.status).toBe(303);
    expect(typed['startsAt']).toBe('2099-01-31T21:00:07');
    expect((await browser.open(path)).html).toBe(before.html);
  });
});

test('rascunho: muda todos os campos, continua rascunho e volta à gestão com o aviso', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);

  const page = await browser.submit(path, changed);

  expect(page.status).toBe(303);
  expect(page.location).toBe(`${path}?notice=saved`);
  const managed = await browser.open(page.location ?? '');
  expect(managed.status).toBe(200);
  expect(managed.html).toContain('<p class="notice" role="status">Alterações salvas.</p>');
  expectSaved(managed, changed.name, ['Rascunho', '01/02/2099 às 20:30', 'Casa Nova', '<dd>80</dd>', 'R$ 150,00']);
  const list = await browser.open('/organizer/events');
  expect(list.html).toContain(`href="${path}">${changed.name}</a>`);
  expect(list.html).not.toContain(eventFields.name);
});

test('a lotação também diminui', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);

  expect((await browser.submit(path, { ...eventFields, capacity: '1' })).status).toBe(303);

  expect(savedData(await browser.open(path))).toContain('<dd>1</dd>');
});

describe('edição inválida: 422 na página de gestão, com as mensagens, e nada é gravado', () => {
  test('todas as mensagens de uma vez; no topo, os dados salvos, e no formulário, o que foi digitado', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(path, {
      name: 'Trocado',
      startsAt: startingIn(-86_400),
      venue: 'Casa Nova',
      capacity: '0',
      price: '0',
    });

    expect(page.status).toBe(422);
    for (const message of [startInPast, messages.capacity, messages.price]) {
      expect(page.html).toContain(message);
    }
    expect(page.html).not.toContain('role="status"');
    expectSaved(page, eventFields.name, ['Rascunho', '31/01/2099 às 21:00', 'Bar do Porto', '<dd>50</dd>', 'R$ 100,00']);
    expect(page.html).toMatch(/name="name"[^>]* value="Trocado"/);
    expect(page.html).toContain(`<form method="post" action="${path}">`);
    await expectUnchanged(browser, path);
    expect((await browser.open(path)).html).not.toContain('Trocado');
  });

  test.each<[string, Readonly<Record<string, string>>, readonly string[]]>([
    ['só com o nome', { name: 'Trocado' }, [messages.startsAt, messages.venue, messages.capacity, messages.price]],
    ['nome vazio', { ...changed, name: '' }, [messages.name]],
    ['local acima do limite', { ...changed, venue: 'v'.repeat(201) }, [messages.venue]],
    ['data que não existe', { ...changed, startsAt: '2099-02-31T21:00' }, [messages.startsAt]],
    ['data de hoje, mais cedo', { ...changed, startsAt: startingIn(-60) }, [startInPast]],
    ['lotação com vírgula', { ...changed, capacity: '10,5' }, [messages.capacity]],
    ['preço com ponto fora do milhar', { ...changed, price: '10.50' }, [messages.price]],
  ])('%s', async (_case, fields, expected) => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(path, fields);

    expect(page.status).toBe(422);
    for (const message of [...Object.values(messages), startInPast]) {
      expect(page.html.includes(message), message).toBe(expected.includes(message));
    }
    await expectUnchanged(browser, path);
  });
});

test('rascunho cuja data já passou ainda se edita, trocando a data', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser, { startsAt: startingIn(2) });
  await sleep(3000);

  const kept = await browser.submit(path, { ...changed, startsAt: startingIn(-1) });
  const moved = await browser.submit(path, changed);

  expect(kept.status).toBe(422);
  expect(kept.html).toContain(startInPast);
  expect(moved.status).toBe(303);
  expect(savedData(await browser.open(path))).toContain('01/02/2099 às 20:30');
});

describe('o mesmo evento salvo em duas abas', () => {
  const second = { name: 'Segunda aba', startsAt: '2099-03-01T19:00', venue: 'Outro bar', capacity: '30', price: '20,00' };

  test('uma depois da outra: as duas gravam, e ficam todos os campos da última', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const pages = [await browser.submit(path, changed), await browser.submit(path, second)];

    expect(pages.map(({ status }) => status)).toEqual([303, 303]);
    expectSaved(await browser.open(path), second.name, ['01/03/2099 às 19:00', 'Outro bar', '<dd>30</dd>', 'R$ 20,00']);
  });

  test('ao mesmo tempo: as duas gravam, e ficam todos os campos de uma delas', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const pages = await Promise.all([browser.submit(path, changed), browser.submit(path, second)]);

    expect(pages.map(({ status }) => status)).toEqual([303, 303]);
    const saved = savedData(await browser.open(path));
    const shown = [
      [changed.name, '01/02/2099 às 20:30', 'Casa Nova', '<dd>80</dd>', 'R$ 150,00'],
      [second.name, '01/03/2099 às 19:00', 'Outro bar', '<dd>30</dd>', 'R$ 20,00'],
    ].filter((texts) => texts.every((text) => saved.includes(text)));
    expect(shown).toHaveLength(1);
  });
});

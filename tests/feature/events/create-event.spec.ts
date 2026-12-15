import { expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createEvent } from '../../_shared/events.js';

test('a página de criação traz o formulário, e "Meus eventos" leva a ela', async () => {
  const { browser } = await logInOrganizer();

  const list = await browser.open('/organizer/events');
  const page = await browser.open('/organizer/events/new');

  expect(list.html).toContain('href="/organizer/events/new">Criar evento</a>');
  expect(page.status).toBe(200);
  expect(page.html).toContain('<title>Criar evento · Catraca</title>');
  expect(page.html).toContain('<form method="post" action="/organizer/events">');
  for (const field of ['name', 'startsAt', 'venue', 'capacity', 'price']) {
    expect(page.html).toContain(`name="${field}"`);
  }
});

test('nome e local sem maxlength, na criação e na gestão: o navegador conta unidades UTF-16, e o limite é do servidor', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);

  for (const address of ['/organizer/events/new', path]) {
    const { html } = await browser.open(address);
    const inputs = html.match(/<input [^>]*id="(?:name|venue)"[^>]*>/g);

    expect(inputs, address).toHaveLength(2);
    for (const input of inputs ?? []) {
      expect(input, address).not.toContain('maxlength');
    }
  }
});

test('a página de criação traz a máscara do preço', async () => {
  const { browser } = await logInOrganizer();

  expect((await browser.open('/organizer/events/new')).html).toContain(
    '<script type="module" src="/assets/price-field.js"></script>',
  );
});

test('evento válido: grava o rascunho e leva à página de gestão, com os dados salvos e o aviso', async () => {
  const { browser } = await logInOrganizer();

  const { id, path, page } = await createEvent(browser, { name: ' Jazz ', capacity: '1.000', price: '1.234,50' });

  expect(page.status).toBe(303);
  expect(page.location).toBe(`/organizer/events/${id}?notice=created`);
  expect(id).toMatch(/^evt_[\w-]{16}$/);
  const { status, html } = await browser.open(page.location ?? '');
  expect(status).toBe(200);
  expect(html).toContain('<title>Jazz · Catraca</title>');
  expect(html).toContain('<h1>Jazz</h1>');
  for (const text of ['Evento criado em rascunho.', 'Rascunho', '31/01/2099 às 21:00', 'Bar do Porto', 'R$ 1.234,50']) {
    expect(html).toContain(text);
  }
  expect(html).toContain('<dd>1.000</dd>');

  const list = await browser.open('/organizer/events');
  expect(list.html).toContain(`href="${path}">Jazz</a>`);
  for (const text of ['Rascunho', '31/01/2099 às 21:00', 'Bar do Porto']) {
    expect(list.html).toContain(text);
  }
});

test('os valores no limite são aceitos', async () => {
  const { browser } = await logInOrganizer();
  const name = 'n'.repeat(100);
  const venue = 'v'.repeat(200);

  const smallest = await createEvent(browser, { capacity: '1', price: '0,01' });
  const largest = await createEvent(browser, { name, venue, capacity: '1.000.000', price: '1.000.000,00' });

  expect((await browser.open(smallest.path)).html).toMatch(/<dd>1<\/dd>[^]*R\$ 0,01/);
  const { html } = await browser.open(largest.path);
  for (const text of [name, venue, '<dd>1.000.000</dd>', 'R$ 1.000.000,00']) {
    expect(html).toContain(text);
  }
});

test('nome e local no limite, com emojis: o limite conta caracteres, e o texto fica inteiro', async () => {
  const { browser } = await logInOrganizer();
  const name = '😀'.repeat(100);
  const venue = '😀'.repeat(200);

  const { page, path } = await createEvent(browser, { name, venue });

  expect(page.status).toBe(303);
  const { html } = await browser.open(path);
  expect(html).toContain(`<h1>${name}</h1>`);
  expect(html).toContain(venue);
});

test('lotação e preço com espaços nas pontas são aceitos sem eles, como o nome e o local', async () => {
  const { browser } = await logInOrganizer();

  const { page, path } = await createEvent(browser, { capacity: ' 1.000 ', price: ' 10,00 ' });

  expect(page.status).toBe(303);
  const { html } = await browser.open(path);
  expect(html).toContain('1.000');
  expect(html).toContain('R$ 10,00');
});

test('o mesmo formulário enviado duas vezes cria dois rascunhos, cada um com a sua página', async () => {
  const { browser } = await logInOrganizer();

  const created = await Promise.all([createEvent(browser), createEvent(browser)]);

  const [first, second] = created;
  expect(first.id).not.toBe(second.id);
  const list = await browser.open('/organizer/events');
  for (const { path } of created) {
    expect((await browser.open(path)).status).toBe(200);
    expect(list.html).toContain(`href="${path}"`);
  }
});

test('o aviso só aparece quando o endereço o pede, e com um valor conhecido', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);

  for (const query of ['', '?notice=', '?notice=other', '?notice=constructor', '?notice=created&notice=created']) {
    const { status, html } = await browser.open(`${path}${query}`);
    expect(status).toBe(200);
    expect(html).not.toContain('role="status"');
  }
});

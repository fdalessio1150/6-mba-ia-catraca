import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser, type Page } from '../../_shared/browser.js';
import { createEvent, eventFields } from '../../_shared/events.js';

type Address = Readonly<{ method: 'GET' | 'POST'; path: string; fields?: Readonly<Record<string, string>> }>;

/** Every address of one event. A new one goes here, and all the tests below cover it. */
function addressesOf(event: string): readonly Address[] {
  return [
    { method: 'GET', path: event },
    { method: 'POST', path: event, fields: { ...eventFields, name: 'Invadido' } },
    { method: 'POST', path: event, fields: { name: '' } },
    { method: 'GET', path: `${event}/publication` },
    { method: 'POST', path: `${event}/publication` },
    { method: 'GET', path: `${event}/deletion` },
    { method: 'POST', path: `${event}/deletion` },
    { method: 'GET', path: `${event}/cancellation` },
    { method: 'POST', path: `${event}/cancellation` },
    { method: 'GET', path: `${event}/check-ins` },
    { method: 'POST', path: `${event}/check-ins`, fields: { code: 'ZZZZZZZZ' } },
  ];
}

const generalAddresses: readonly Address[] = [
  { method: 'GET', path: '/organizer/events' },
  { method: 'GET', path: '/organizer/events/new' },
  { method: 'POST', path: '/organizer/events', fields: { name: 'Invadido' } },
];

const fields = { name: 'Evento alheio', venue: 'Local alheio', price: '123,45' };
const eventData = [fields.name, fields.venue, fields.price];

const longId = 'x'.repeat(150);
const unknownIds = [
  ['que não existe', 'evt_naoexiste0000000'],
  ['sem o formato', 'evt_x'],
  ['vazio', ''],
  ['com caractere nulo', '%00'],
  ['com caractere nulo no fim', 'evt_naoexiste000000%00'],
  ['com mais de 100 caracteres', longId],
  ['quase do tamanho máximo de um endereço', 'x'.repeat(15_000)],
] as const;

function send(browser: Browser, { method, path, fields: sent }: Address): Promise<Page> {
  return method === 'GET' ? browser.open(path) : browser.submit(path, sent);
}

function expectNoEventData({ html }: Page): void {
  for (const text of eventData) {
    expect(html).not.toContain(text);
  }
}

describe('evento que não é da pessoa: 404, sem dizer se ele existe', () => {
  test('de outro organizador: a mesma página do que não existe, e o evento não muda', async () => {
    const owner = await logInOrganizer();
    const { path } = await createEvent(owner.browser, fields);
    const before = await owner.browser.open(path);
    const { browser } = await logInOrganizer();
    const missing = await browser.open('/organizer/events/evt_naoexiste0000000');

    for (const address of addressesOf(path)) {
      const page = await send(browser, address);
      expect(page.status).toBe(404);
      expect(page.html).toContain('Página não encontrada.');
      expect(page.html).toBe(missing.html);
      expectNoEventData(page);
    }

    const after = await owner.browser.open(path);
    expect(after.status).toBe(200);
    expect(after.html).toBe(before.html);
  });

  test.each(unknownIds)('id %s', async (_case, id) => {
    const { browser } = await logInOrganizer();

    for (const address of addressesOf(`/organizer/events/${id}`)) {
      const page = await send(browser, address);
      expect(page.status).toBe(404);
      expect(page.headers.get('cache-control')).toBe('no-store');
      expect(page.html).toContain('Página não encontrada.');
      expect(page.html).toContain('<span class="viewer">Olga</span>');
    }
  });
});

test('participante: 403 da área em todos os endereços, exista ou não o evento', async () => {
  const owner = await logInOrganizer();
  const { path } = await createEvent(owner.browser, fields);
  const before = await owner.browser.open(path);
  const { browser } = await signUpParticipant();

  const addresses = [...generalAddresses, ...addressesOf(path), ...addressesOf(`/organizer/events/${longId}`)];
  for (const address of addresses) {
    const page = await send(browser, address);
    expect(page.status).toBe(403);
    expect(page.html).toContain('Esta área é só para organizadores.');
    expectNoEventData(page);
  }

  expect((await owner.browser.open(path)).html).toBe(before.html);
});

describe('visitante', () => {
  test('vai para a entrada em todos os endereços, exista ou não o evento', async () => {
    const owner = await logInOrganizer();
    const { path } = await createEvent(owner.browser, fields);
    const before = await owner.browser.open(path);

    const addresses = [...generalAddresses, ...addressesOf(path), ...addressesOf(`/organizer/events/${longId}`)];
    for (const address of addresses) {
      const page = await send(new Browser(), address);
      expect(page.status).toBe(303);
      expect(page.location).toBe(
        address.method === 'GET' ? `/login?next=${encodeURIComponent(address.path)}` : '/login',
      );
      expectNoEventData(page);
    }

    expect((await owner.browser.open(path)).html).toBe(before.html);
  });

  test('depois de entrar como dono, chega à gestão do evento', async () => {
    const { browser: ownerBrowser, email, password } = await logInOrganizer();
    const { path } = await createEvent(ownerBrowser, fields);
    const browser = new Browser();

    const page = await browser.submit('/login', { email, password, next: path });

    expect(page.status).toBe(303);
    expect(page.location).toBe(path);
    expect((await browser.open(path)).html).toContain(`<h1>${fields.name}</h1>`);
  });
});

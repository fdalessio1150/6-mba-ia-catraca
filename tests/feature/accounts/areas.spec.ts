import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';

const organizerPaths = ['/organizer', '/organizer/', '/organizer/events', '/organizer/events/evt_x', '/organizer/nada'];
const onlyOrganizers = 'Esta área é só para organizadores.';
const onlyParticipants = 'Esta área é só para participantes.';

describe('sem sessão válida, endereço de área leva à entrada, com o endereço pedido', () => {
  async function expectSentToLogIn(browser: Browser, path: string): Promise<void> {
    const page = await browser.open(path);
    expect(page.status).toBe(303);
    expect(page.location).toBe(`/login?next=${encodeURIComponent(path)}`);
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(page.html).toBe('');
  }

  test.each([...organizerPaths, '/organizer/events?x=1&y=a%26b', '/my-tickets', '/my-tickets?x=1'])(
    'visitante em %s',
    async (path) => {
      await expectSentToLogIn(new Browser(), path);
    },
  );

  test('cookie inventado', async () => {
    const browser = new Browser();
    browser.setCookie(sessionCookie, 'inventado');

    await expectSentToLogIn(browser, '/organizer/events');
    await expectSentToLogIn(browser, '/my-tickets');
  });

  test.each([
    ['organizador', logInOrganizer, '/organizer/events'],
    ['participante', signUpParticipant, '/my-tickets'],
  ])('%s com a sessão encerrada em "Sair"', async (_role, logIn, path) => {
    const { browser } = await logIn();
    const old = new Browser();
    old.setCookie(sessionCookie, browser.cookie(sessionCookie) ?? '');
    expect((await old.open(path)).status).toBe(200);

    await browser.submit('/logout');

    await expectSentToLogIn(old, path);
  });

  test.each([
    ['organizador', logInOrganizer, '/organizer/events'],
    ['participante', signUpParticipant, '/my-tickets'],
  ])('%s com a sessão vencida', async (_role, logIn, path) => {
    const { id, browser } = await logIn();
    expect((await browser.open(path)).status).toBe(200);

    await database.query("update sessions set expires_at = now() - interval '1 second' where account_id = $1", [id]);

    await expectSentToLogIn(browser, path);
  });
});

describe('papel errado', () => {
  test('participante em qualquer endereço de /organizer: 403, sempre a mesma página', async () => {
    const { browser } = await signUpParticipant();

    const pages = await Promise.all([
      ...organizerPaths.map((path) => browser.open(path)),
      browser.submit('/organizer/events', { name: 'x' }),
    ]);

    for (const page of pages) {
      expect(page.status).toBe(403);
      expect(page.headers.get('cache-control')).toBe('no-store');
      expect(page.html).toContain(onlyOrganizers);
      expect(page.html).not.toContain('Meus eventos');
      expect(page.html).toBe(pages[0]?.html);
    }
  });

  test('organizador em "Meus ingressos": 403', async () => {
    const { browser } = await logInOrganizer();

    const page = await browser.open('/my-tickets');

    expect(page.status).toBe(403);
    expect(page.html).toContain(onlyParticipants);
    expect(page.html).not.toContain('Meus ingressos');
  });
});

describe('papel certo', () => {
  test('organizador: /organizer leva a "Meus eventos"', async () => {
    const { browser } = await logInOrganizer();

    const area = await browser.open('/organizer');
    const events = await browser.open('/organizer/events');

    expect(area.status).toBe(303);
    expect(area.location).toBe('/organizer/events');
    expect(events.status).toBe(200);
    expect(events.html).toContain('<title>Meus eventos · Catraca</title>');
    expect(events.html).toContain('<h1>Meus eventos</h1>');
  });

  test('organizador em endereço da área que não existe: 404, com o cabeçalho dele', async () => {
    const { browser } = await logInOrganizer();

    for (const page of [await browser.open('/organizer/nada'), await browser.submit('/organizer/nada')]) {
      expect(page.status).toBe(404);
      expect(page.html).toContain('Página não encontrada.');
      expect(page.html).toContain('<span class="viewer">Olga</span>');
    }
  });

  test('participante: "Meus ingressos"', async () => {
    const { browser } = await signUpParticipant();

    const page = await browser.open('/my-tickets');

    expect(page.status).toBe(200);
    expect(page.html).toContain('<title>Meus ingressos · Catraca</title>');
    expect(page.html).toContain('<h1>Meus ingressos</h1>');
  });
});

test('fora das áreas, endereço que não existe continua 404 para todos, sem pedir para entrar', async () => {
  const { browser } = await signUpParticipant();

  for (const visitor of [new Browser(), browser]) {
    for (const path of ['/organizers', '/my-tickets/nada']) {
      expect((await visitor.open(path)).status).toBe(404);
    }
  }
});

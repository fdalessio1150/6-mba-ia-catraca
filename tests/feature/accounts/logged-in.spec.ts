import { beforeEach, describe, expect, test } from 'vitest';
import { hashToken } from '@/app/accounts/session.js';
import { logInOrganizer, newEmail, signUpParticipant, type TestAccount } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { webUrl } from '../../_shared/stack.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';

function tokenOf(browser: Browser): string {
  return browser.cookie(sessionCookie) ?? '';
}

/** Another browser with the same cookie, which stays as it is when the first one gets a new one. */
function withCookieOf(browser: Browser): Browser {
  const copy = new Browser();
  copy.setCookie(sessionCookie, tokenOf(browser));
  return copy;
}

async function expectLoggedInAs(browser: Browser, name: string): Promise<void> {
  expect((await browser.open('/')).html).toContain(`<span class="viewer">${name}</span>`);
}

async function expectVisitor(browser: Browser): Promise<void> {
  const { status, html } = await browser.open('/');
  expect(status).toBe(200);
  expect(html).toContain('Criar conta');
  expect(html).not.toContain('Sair');
}

describe('sair', () => {
  test.each([
    ['organizador', logInOrganizer],
    ['participante', signUpParticipant],
  ])('%s: vai para a vitrine como visitante, e o cookie antigo deixa de valer', async (_role, logIn) => {
    const { id, browser } = await logIn();
    const old = withCookieOf(browser);

    const page = await browser.submit('/logout');

    expect(page.status).toBe(303);
    expect(page.location).toBe('/');
    expect(browser.cookie(sessionCookie)).toBeUndefined();
    await expectVisitor(browser);
    await expectVisitor(old);
    expect((await database.query('select 1 from sessions where account_id = $1', [id])).rowCount).toBe(0);
  });

  test('encerra só a sessão deste navegador, e dá para entrar de novo', async () => {
    const { name, email, password, browser } = await signUpParticipant();
    const other = new Browser();
    await other.submit('/login', { email, password });

    await browser.submit('/logout');

    await expectVisitor(browser);
    await expectLoggedInAs(other, name);
    expect((await browser.submit('/login', { email, password })).status).toBe(303);
    await expectLoggedInAs(browser, name);
  });

  test('sem estar logado, com cookie inventado ou já encerrado: também vai para a vitrine', async () => {
    const invented = new Browser();
    invented.setCookie(sessionCookie, 'inventado');
    const { browser } = await signUpParticipant();
    const ended = withCookieOf(browser);
    await browser.submit('/logout');

    for (const visitor of [new Browser(), invented, ended]) {
      const page = await visitor.submit('/logout');
      expect(page.status).toBe(303);
      expect(page.location).toBe('/');
      expect(visitor.cookie(sessionCookie)).toBeUndefined();
    }
  });

  // SameSite=Lax keeps the cookie out of a form sent by another site, but not the answer from erasing it.
  test('pedido sem o cookie não apaga o cookie do navegador', async () => {
    const response = await fetch(`${webUrl()}/logout`, { method: 'POST', redirect: 'manual' });

    expect(response.status).toBe(303);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  test('um link não encerra a sessão', async () => {
    const { name, browser } = await signUpParticipant();

    expect((await browser.open('/logout')).status).toBe(404);

    await expectLoggedInAs(browser, name);
  });
});

describe('logado que abre a entrada ou o cadastro', () => {
  test.each([
    ['organizador', logInOrganizer, '/organizer/events'],
    ['participante', signUpParticipant, '/'],
  ])('%s: vai direto ao destino', async (_role, logIn, destination) => {
    const { name, browser } = await logIn();

    for (const path of ['/login', '/signup']) {
      const page = await browser.open(path);
      expect(page.status).toBe(303);
      expect(page.location).toBe(destination);
    }
    await expectLoggedInAs(browser, name);
  });

  test('com a sessão vencida, vê o formulário', async () => {
    const { id, browser } = await signUpParticipant();
    await database.query("update sessions set expires_at = now() - interval '1 second' where account_id = $1", [id]);

    expect((await browser.open('/login')).status).toBe(200);
    expect((await browser.open('/signup')).status).toBe(200);
  });
});

describe('logado que envia a entrada ou o cadastro', () => {
  let ana: TestAccount;
  let old: Browser;

  beforeEach(async () => {
    ana = await signUpParticipant({ name: 'Ana' });
    old = withCookieOf(ana.browser);
  });

  async function expectSessionReplaced(name: string): Promise<void> {
    expect(tokenOf(ana.browser)).not.toBe(tokenOf(old));
    await expectLoggedInAs(ana.browser, name);
    await expectVisitor(old);
    const { rowCount } = await database.query('select 1 from sessions where token_hash = $1', [
      hashToken(tokenOf(old)),
    ]);
    expect(rowCount).toBe(0);
  }

  test('entrada na mesma conta: a sessão nova substitui a anterior, e a de outro navegador continua', async () => {
    const other = new Browser();
    await other.submit('/login', { email: ana.email, password: ana.password });

    const page = await ana.browser.submit('/login', { email: ana.email, password: ana.password });

    expect(page.status).toBe(303);
    await expectSessionReplaced('Ana');
    await expectLoggedInAs(other, 'Ana');
  });

  test('entrada em outra conta: passa a ser ela, e a sessão anterior deixa de valer', async () => {
    const { email, password } = await logInOrganizer();

    const page = await ana.browser.submit('/login', { email, password });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/organizer/events');
    await expectSessionReplaced('Olga');
  });

  test('cadastro: passa a ser a conta nova, e a sessão anterior deixa de valer', async () => {
    const { page } = await signUpParticipant({ name: 'Bia' }, ana.browser);

    expect(page.status).toBe(303);
    expect(page.location).toBe('/');
    await expectSessionReplaced('Bia');
  });

  test('recusados, a sessão continua valendo', async () => {
    const logIn = await ana.browser.submit('/login', { email: ana.email, password: 'senha-errada' });
    const invalid = await ana.browser.submit('/signup', { name: '', email: newEmail(), password: 'segredo-123' });
    const taken = await ana.browser.submit('/signup', { name: 'Bia', email: ana.email, password: 'segredo-123' });

    expect([logIn, invalid, taken].map(({ status }) => status)).toEqual([422, 422, 422]);
    expect(tokenOf(ana.browser)).toBe(tokenOf(old));
    await expectLoggedInAs(old, 'Ana');
  });
});

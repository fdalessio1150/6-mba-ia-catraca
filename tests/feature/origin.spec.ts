import { describe, expect, test } from 'vitest';
import { logInOrganizer, newEmail, signUpParticipant } from '../_shared/accounts.js';
import { Browser, type Page } from '../_shared/browser.js';
import { createTestPool } from '../_shared/database.js';
import { createEvent } from '../_shared/events.js';
import { webUrl } from '../_shared/stack.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';
const refused = 'Envio recusado: o formulário não veio de uma página da Catraca.';

/** Another port of the same host is the same site for `SameSite`, and the cookie goes with the form. */
function otherPort(): string {
  const url = new URL(webUrl());
  url.port = String(Number(url.port) + 1);
  return url.origin;
}

const foreignOrigins: readonly (readonly [string, () => string])[] = [
  ['outro site', () => 'http://evil.example'],
  ['outra porta do mesmo host', otherPort],
  ['null', () => 'null'],
  ['mal formada', () => 'nada'],
];

function expectRefused(page: Page): void {
  expect(page.status).toBe(403);
  expect(page.headers.get('cache-control')).toBe('no-store');
  expect(page.html).toContain(refused);
}

async function statusOf(browser: Browser, path: string): Promise<string> {
  const { html } = await browser.open(path);
  return /Rascunho|Publicado/.exec(html)?.[0] ?? `nenhum, em:\n${html}`;
}

describe.each(foreignOrigins)('formulário enviado de outra origem (%s): 403, e nada muda', (_case, origin) => {
  test('publicar, com a sessão do dono', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(`${path}/publication`, {}, { origin: origin() });

    expectRefused(page);
    expect(await statusOf(browser, path)).toBe('Rascunho');
  });

  test('criar evento, sem sessão: a recusa, e não a entrada', async () => {
    const page = await new Browser().submit('/organizer/events', { name: 'x' }, { origin: origin() });

    expectRefused(page);
  });

  test('entrar: não cria a sessão', async () => {
    const { email, password } = await signUpParticipant();
    const browser = new Browser();

    const page = await browser.submit('/login', { email, password }, { origin: origin() });

    expectRefused(page);
    expect(browser.cookie(sessionCookie)).toBeUndefined();
  });

  test('criar conta: não cria a conta', async () => {
    const email = newEmail();

    const page = await new Browser().submit(
      '/signup',
      { name: 'Ana', email, password: 'segredo-123' },
      { origin: origin() },
    );

    expectRefused(page);
    const { rowCount } = await database.query('select 1 from accounts where email = $1', [email]);
    expect(rowCount).toBe(0);
  });

  test('sair: a sessão continua valendo', async () => {
    const { browser } = await logInOrganizer();

    const page = await browser.submit('/logout', {}, { origin: origin() });

    expectRefused(page);
    expect((await browser.open('/organizer/events')).status).toBe(200);
  });
});

describe('formulário enviado da própria origem: segue como sem o cabeçalho', () => {
  test('publicar', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(`${path}/publication`, {}, { origin: webUrl() });

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${path}?notice=published`);
    expect(await statusOf(browser, path)).toBe('Publicado');
  });

  test('entrar', async () => {
    const { email, password } = await signUpParticipant();
    const browser = new Browser();

    const page = await browser.submit('/login', { email, password }, { origin: webUrl() });

    expect(page.status).toBe(303);
    expect(browser.cookie(sessionCookie)).toBeDefined();
  });
});

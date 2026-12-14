import { readFile } from 'node:fs/promises';
import { describe, expect, onTestFinished, test } from 'vitest';
import { hashToken } from '@/app/accounts/session.js';
import { logInOrganizer, newEmail, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { webUrl } from '../../_shared/stack.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';
const refusal = 'E-mail ou senha incorretos.';

test('a página de entrada traz o formulário, e ela e a de cadastro levam uma à outra', async () => {
  const visitor = new Browser();

  const logIn = await visitor.open('/login');
  const signUp = await visitor.open('/signup');

  expect(logIn.status).toBe(200);
  expect(logIn.html).toContain('<form method="post" action="/login">');
  for (const field of ['email', 'password']) {
    expect(logIn.html).toContain(`name="${field}"`);
  }
  expect(logIn.html).not.toContain(refusal);
  // Besides the link of the header.
  expect(mainOf(logIn.html)).toContain('href="/signup"');
  expect(mainOf(signUp.html)).toContain('href="/login"');
});

function mainOf(html: string): string {
  return html.slice(html.indexOf('<main>'));
}

describe('entrada correta', () => {
  test('de organizador: vai para "Meus eventos", logado', async () => {
    const { browser, page } = await logInOrganizer();

    expect(page.status).toBe(303);
    expect(page.location).toBe('/organizer/events');
    const { html } = await browser.open('/');
    expect(html).toContain('Olga');
    expect(html).toContain('Meus eventos');
    expect(html).toContain('Sair');
  });

  test('de participante: vai para a vitrine, logado, e a sessão do outro navegador continua', async () => {
    const { browser: first, email, password } = await signUpParticipant({ name: 'Ana' });
    const second = new Browser();

    const page = await second.submit('/login', { email, password });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/');
    expect(page.headers.getSetCookie()[0]).toMatch(/^catraca_session=[\w-]{43}; .*HttpOnly; SameSite=Lax$/);
    for (const browser of [first, second]) {
      const { html } = await browser.open('/');
      expect(html).toContain('Ana');
      expect(html).toContain('Meus ingressos');
    }
  });

  test('o e-mail vale com maiúsculas e espaços nas pontas', async () => {
    const { email, password } = await signUpParticipant();

    const page = await new Browser().submit('/login', { email: ` ${email.toUpperCase()} `, password });

    expect(page.status).toBe(303);
  });

  test('apaga as sessões vencidas da conta, e só elas', async () => {
    const { id, email, password } = await signUpParticipant();
    const other = await signUpParticipant();
    await database.query(
      "update sessions set expires_at = now() - interval '1 second' where account_id = any($1::text[])",
      [[id, other.id]],
    );
    const valid = new Browser();
    await valid.submit('/login', { email, password });
    const last = new Browser();

    await last.submit('/login', { email, password });

    const { rows } = await database.query<{ token_hash: string }>(
      'select token_hash from sessions where account_id = $1',
      [id],
    );
    const tokens = [valid, last].map((browser) => hashToken(browser.cookie(sessionCookie) ?? ''));
    expect(rows.map(({ token_hash }) => token_hash).sort()).toEqual(tokens.sort());
    expect((await database.query('select 1 from sessions where account_id = $1', [other.id])).rowCount).toBe(1);
  });
});

describe('entrada recusada: 422, com a mesma mensagem, e nenhuma sessão', () => {
  test.each<[string, Record<string, string>]>([
    ['senha errada', { password: 'senha-errada' }],
    ['senha com espaço a mais', { password: 'segredo-123 ' }],
    ['e-mail inexistente', { email: newEmail() }],
    ['e-mail mal formado', { email: 'ana@' }],
    ['e-mail com caractere nulo', { email: 'a\0na@example.com' }],
    ['e-mail vazio', { email: '' }],
    ['senha vazia', { password: '' }],
  ])('%s', async (_case, wrong) => {
    const { id, email, password } = await signUpParticipant();
    const browser = new Browser();

    const page = await browser.submit('/login', { email, password, ...wrong });

    expect(page.status).toBe(422);
    expect(page.html).toContain(refusal);
    expect(browser.cookie(sessionCookie)).toBeUndefined();
    // Only the one of the sign up.
    expect((await database.query('select 1 from sessions where account_id = $1', [id])).rowCount).toBe(1);
  });

  test.each<[string, RequestInit]>([
    ['campos ausentes', { body: new URLSearchParams({ other: 'x' }) }],
    ['formulário sem corpo', {}],
    ['campos repetidos', { body: new URLSearchParams('email=a&email=b&password=a&password=b') }],
  ])('%s', async (_case, init) => {
    const response = await fetch(`${webUrl()}/login`, { method: 'POST', ...init });

    expect(response.status).toBe(422);
    expect(await response.text()).toContain(refusal);
  });

  test('o formulário mantém o e-mail, como texto, e não a senha', async () => {
    const page = await new Browser().submit('/login', { email: '"><b>ana</b>', password: 'senha-errada' });

    expect(page.html).toContain('value="&#34;&gt;&lt;b&gt;ana&lt;/b&gt;"');
    expect(page.html).not.toContain('senha-errada');
  });
});

test('as contas dos dados iniciais entram com as credenciais do README', async () => {
  const readme = await readFile(new URL('../../../README.md', import.meta.url), 'utf8');
  const section = /^## Credenciais$(.*?)^## /ms.exec(readme)?.[1] ?? '';
  const credentials = [...section.matchAll(/^\| (.+?) \| `(.+?)` \| `(.+?)` \|$/gm)];
  expect(credentials.map(([, account]) => account)).toEqual(['Organizador A', 'Organizador B', 'Participante']);

  const locations: (string | null)[] = [];
  for (const [, , email = '', password = ''] of credentials) {
    const browser = new Browser();
    locations.push((await browser.submit('/login', { email, password })).location);
    endSessionWhenFinished(browser);
  }

  expect(locations).toEqual(['/organizer/events', '/organizer/events', '/']);
});

/** For the accounts that no test may delete. */
function endSessionWhenFinished(browser: Browser): void {
  onTestFinished(async () => {
    await database.query('delete from sessions where token_hash = $1', [
      hashToken(browser.cookie(sessionCookie) ?? ''),
    ]);
  });
}

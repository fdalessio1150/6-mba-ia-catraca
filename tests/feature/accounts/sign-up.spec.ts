import { expect, test } from 'vitest';
import { newEmail, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';

const database = createTestPool();
const sessionCookie = 'catraca_session';
const sevenDays = 7 * 24 * 60 * 60 * 1000;

test('a página de cadastro traz o formulário e a regra da senha', async () => {
  const page = await new Browser().open('/signup');

  expect(page.status).toBe(200);
  expect(page.html).toContain('<form method="post" action="/signup">');
  for (const field of ['name', 'email', 'password']) {
    expect(page.html).toContain(`name="${field}"`);
  }
  expect(page.html).toContain('pelo menos 8 caracteres');
});

test('o nome não tem maxlength: o navegador conta unidades UTF-16, e o limite é do servidor', async () => {
  const { html } = await new Browser().open('/signup');

  const input = /<input [^>]*id="name"[^>]*>/.exec(html)?.[0];

  expect(input).toBeDefined();
  expect(input).not.toContain('maxlength');
});

test('cadastro válido: cria a conta de participante e já entra', async () => {
  const { id, browser, page } = await signUpParticipant({ name: 'Ana' });

  expect(page.status).toBe(303);
  expect(page.location).toBe('/');
  const { rows } = await database.query('select id, role, name from accounts where id = $1', [id]);
  expect(rows).toEqual([{ id: expect.stringMatching(/^usr_[\w-]{16}$/) as string, role: 'participant', name: 'Ana' }]);

  const { html } = await browser.open('/');
  expect(html).toContain('Ana');
  expect(html).toContain('Meus ingressos');
  expect(html).toContain('Sair');
  expect(html).not.toContain('Criar conta');
  expect((await browser.open('/nada')).html).toContain('Meus ingressos');
});

test('o cookie fica fora do alcance de scripts e de outros sites, e vale 7 dias', async () => {
  const { page } = await signUpParticipant();

  const [cookie = '', ...others] = page.headers.getSetCookie();
  expect(others).toEqual([]);
  const attributes = cookie.split('; ');
  expect(attributes[0]).toMatch(/^catraca_session=[\w-]{43}$/);
  expect(attributes).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/']));
  const expires = attributes.find((attribute) => attribute.startsWith('Expires='))?.slice('Expires='.length) ?? '';
  expect(Math.abs(Date.parse(expires) - Date.now() - sevenDays)).toBeLessThan(60_000);
});

test('no banco não ficam a senha nem o token da sessão', async () => {
  const { id, password, browser } = await signUpParticipant();

  const { rows } = await database.query<{ password_hash: string; token_hash: string }>(
    'select password_hash, token_hash from accounts join sessions on account_id = accounts.id where accounts.id = $1',
    [id],
  );

  expect(rows).toHaveLength(1);
  expect(rows[0]?.password_hash).toMatch(/^scrypt\$16384\$8\$5\$/);
  expect(JSON.stringify(rows)).not.toContain(password);
  expect(JSON.stringify(rows)).not.toContain(browser.cookie(sessionCookie));
});

test('nome e e-mail são gravados sem os espaços das pontas, e o e-mail em minúsculas', async () => {
  const email = newEmail();

  const { id } = await signUpParticipant({ name: '  Ana Maria ', email: ` ${email.toUpperCase()} ` });

  const { rows } = await database.query('select name, email from accounts where id = $1', [id]);
  expect(rows).toEqual([{ name: 'Ana Maria', email }]);
});

test('nome com HTML aparece como texto', async () => {
  const { browser } = await signUpParticipant({ name: '<b>Ana</b>' });

  const { html } = await browser.open('/');

  expect(html).toContain('&lt;b&gt;Ana');
  expect(html).not.toContain('<b>Ana</b>');
});

test('cookie inventado ou sessão vencida: o cabeçalho é o de visitante', async () => {
  const invented = new Browser();
  invented.setCookie(sessionCookie, 'inventado');
  const { id, browser } = await signUpParticipant();
  await database.query("update sessions set expires_at = now() - interval '1 second' where account_id = $1", [id]);

  for (const visitor of [invented, browser]) {
    const { status, html } = await visitor.open('/');
    expect(status).toBe(200);
    expect(html).toContain('Criar conta');
    expect(html).not.toContain('Sair');
  }
});

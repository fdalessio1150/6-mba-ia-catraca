import { describe, expect, test } from 'vitest';
import { newEmail, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { postOversized } from '../../_shared/oversized-body.js';
import { webUrl } from '../../_shared/stack.js';

const database = createTestPool();

const messages = {
  name: 'Informe seu nome.',
  email: 'Informe um e-mail válido.',
  password: 'A senha precisa ter pelo menos 8 caracteres.',
};
const emailTaken = 'Já existe uma conta com este e-mail.';
const failure = 'Não foi possível concluir. Tente de novo.';

/** The messages of the page, in the order of the fields. */
function shownMessages(html: string): string[] {
  return [...Object.values(messages), emailTaken].filter((message) => html.includes(message));
}

async function accountsWith(email: string): Promise<unknown[]> {
  const { rows } = await database.query<Record<string, unknown>>('select * from accounts where email = $1', [email]);
  return rows;
}

describe('campo inválido: 422, com a mensagem dele, e nada é gravado', () => {
  test.each<[string, Record<string, string>, (keyof typeof messages)[]]>([
    ['nome vazio', { name: '' }, ['name']],
    ['nome só com espaços', { name: '  ' }, ['name']],
    ['nome acima do limite', { name: 'a'.repeat(101) }, ['name']],
    ['nome com caractere nulo', { name: 'A\0na' }, ['name']],
    ['senha com 7 caracteres', { password: '1234567' }, ['password']],
    ['nome e senha, os dois de uma vez', { name: '', password: '' }, ['name', 'password']],
  ])('%s', async (_case, invalid, fields) => {
    const email = newEmail();
    const browser = new Browser();

    const page = await browser.submit('/signup', { name: 'Ana', email, password: 'segredo-123', ...invalid });

    expect(page.status).toBe(422);
    expect(shownMessages(page.html)).toEqual(fields.map((field) => messages[field]));
    expect(browser.cookie('catraca_session')).toBeUndefined();
    expect(await accountsWith(email)).toEqual([]);
  });

  test.each([
    ['vazio', ''],
    ['mal formado', 'ana.example.com'],
    ['acima do limite', `${'a'.repeat(60)}@${'b'.repeat(190)}.com`],
  ])('e-mail %s', async (_case, email) => {
    const page = await new Browser().submit('/signup', { name: 'Ana', email, password: 'segredo-123' });

    expect(page.status).toBe(422);
    expect(shownMessages(page.html)).toEqual([messages.email]);
  });

  test.each<[string, RequestInit]>([
    ['campos ausentes', { body: new URLSearchParams({ other: 'x' }) }],
    ['formulário sem corpo', {}],
    ['campos repetidos', { body: new URLSearchParams('name=a&name=b&email=a&email=b&password=a&password=b') }],
  ])('%s: as três mensagens', async (_case, init) => {
    const response = await fetch(`${webUrl()}/signup`, { method: 'POST', ...init });

    expect(response.status).toBe(422);
    expect(shownMessages(await response.text())).toEqual(Object.values(messages));
  });
});

test('o formulário recusado mantém nome e e-mail, como texto, e não a senha', async () => {
  const page = await new Browser().submit('/signup', { name: '"><b>Ana</b>', email: 'ana@', password: 'curta-1' });

  expect(page.html).toContain('value="&#34;&gt;&lt;b&gt;Ana&lt;/b&gt;"');
  expect(page.html).toContain('value="ana@"');
  expect(page.html).not.toContain('curta-1');
});

test('depois de uma recusa, o mesmo e-mail se cadastra, e 8 caracteres bastam', async () => {
  const email = newEmail();
  await new Browser().submit('/signup', { name: 'Ana', email, password: '1234567' });

  const { page } = await signUpParticipant({ email, password: '12345678' });

  expect(page.status).toBe(303);
});

describe('e-mail já usado', () => {
  test.each<[string, 'participant' | 'organizer', (email: string) => string]>([
    ['de participante', 'participant', (email) => email],
    ['de organizador', 'organizer', (email) => email],
    ['com maiúsculas e espaços nas pontas', 'participant', (email) => ` ${email.toUpperCase()} `],
  ])('%s: 422, e a conta que existe não muda', async (_case, role, spell) => {
    const { id, email } = await signUpParticipant();
    await database.query('update accounts set role = $2 where id = $1', [id, role]);
    const before = await accountsWith(email);
    const browser = new Browser();

    const page = await browser.submit('/signup', { name: 'Outra', email: spell(email), password: 'outra-senha' });

    expect(page.status).toBe(422);
    expect(shownMessages(page.html)).toEqual([emailTaken]);
    expect(page.html).toContain('value="Outra"');
    expect(page.html).toContain(`value="${spell(email)}"`);
    expect(page.html).not.toContain('outra-senha');
    expect(browser.cookie('catraca_session')).toBeUndefined();
    expect(await accountsWith(email)).toEqual(before);
  });

  test('cadastros simultâneos: só um cria a conta', async () => {
    const email = newEmail();

    const attempts = await Promise.all(Array.from({ length: 4 }, () => signUpParticipant({ email })));

    expect(attempts.map(({ page }) => page.status).sort()).toEqual([303, 422, 422, 422]);
    for (const { page } of attempts.filter(({ page }) => page.status === 422)) {
      expect(shownMessages(page.html)).toEqual([emailTaken]);
    }
    expect(await accountsWith(email)).toHaveLength(1);
  });
});

describe('corpo que o cadastro não lê: a página de erro, com o status do motivo', () => {
  test('grande demais: 413', async () => {
    const response = await postOversized('/signup', { 'Content-Type': 'application/x-www-form-urlencoded' });

    expect(response.status).toBe(413);
    expect(response.contentType).toBe('text/html; charset=utf-8');
    expect(response.text).toContain(failure);
    expect(response.text).toContain('href="/login"');
  });

  test.each<[string, number, string, string]>([
    ['JSON', 415, 'application/json', '{"name":"Ana"}'],
    ['texto', 415, 'text/plain', 'name=Ana'],
  ])('%s: %i', async (_case, status, contentType, body) => {
    const response = await fetch(`${webUrl()}/signup`, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
    });

    const html = await response.text();
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(html).toContain(failure);
    expect(html).toContain('href="/login"');
  });
});

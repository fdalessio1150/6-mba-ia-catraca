import { describe, expect, test } from 'vitest';
import { logInOrganizer, newEmail, signUpParticipant } from '../../_shared/accounts.js';
import { Browser } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { webUrl } from '../../_shared/stack.js';

const database = createTestPool();

const asked = '/organizer/events?x=1&y=a%26b';
const outside = [
  'https://example.com',
  '//example.com',
  '/\\example.com',
  '/.//example.com',
  'javascript:alert(1)',
  'http://',
];

/** The address of the form and of every link to the log in or to the sign up, the ones of the header included. */
function accountLinks(html: string): string[] {
  return [...html.matchAll(/href="(\/(?:login|signup)[^"]*)"/g)].map(([, href = '']) => href);
}

function nextField(html: string): string | undefined {
  return /<input type="hidden" name="next" value="([^"]*)">/.exec(html)?.[1];
}

describe('volta à página pedida', () => {
  test('visitante barrado numa área entra e cai no endereço que pediu', async () => {
    const { email, password } = await logInOrganizer();
    const browser = new Browser();
    const logInPath = (await browser.open(asked)).location ?? '';
    const next = new URL(logInPath, webUrl()).searchParams.get('next') ?? '';
    expect(nextField((await browser.open(logInPath)).html)).toBe(asked.replace('&', '&amp;'));

    const page = await browser.submit('/login', { email, password, next });

    expect(page.status).toBe(303);
    expect(page.location).toBe(asked);
    expect((await browser.open(asked)).status).toBe(200);
  });

  test('o cadastro também devolve', async () => {
    const { page } = await signUpParticipant({ next: '/my-tickets' });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/my-tickets');
  });

  test('quem já está logado e abre a entrada ou o cadastro vai direto para lá', async () => {
    const { browser } = await signUpParticipant();

    for (const path of ['/login', '/signup']) {
      expect((await browser.open(`${path}?next=%2Fmy-tickets`)).location).toBe('/my-tickets');
      expect((await browser.open(`${path}?next=%2F%2Fexample.com`)).location).toBe('/');
    }
  });
});

describe('o endereço pedido se mantém', () => {
  test.each(['/login', '/signup'])('em %s: no formulário e em todo link de entrada ou cadastro', async (path) => {
    const query = `?next=${encodeURIComponent(asked)}`;

    const { html } = await new Browser().open(`${path}${query}`);

    expect(nextField(html)).toBe(asked.replace('&', '&amp;'));
    const links = accountLinks(html);
    expect(links).toHaveLength(3);
    expect(new Set(links)).toEqual(new Set([`/login${query}`, `/signup${query}`]));
  });

  test('no formulário recusado', async () => {
    const { email } = await signUpParticipant();
    const visitor = new Browser();
    const next = '/my-tickets';

    const pages = [
      await visitor.submit('/login', { email, password: 'senha-errada', next }),
      await visitor.submit('/login', { next }),
      await visitor.submit('/signup', { name: '', email: newEmail(), password: '', next }),
      await visitor.submit('/signup', { name: 'Ana', email, password: 'segredo-123', next }),
    ];

    for (const { status, html } of pages) {
      expect(status).toBe(422);
      expect(nextField(html)).toBe(next);
      expect(accountLinks(html).every((href) => href.endsWith('?next=%2Fmy-tickets'))).toBe(true);
    }
  });

  test('sem endereço pedido, ou com um de fora, os links ficam sem ele', async () => {
    for (const path of ['/login', '/login?next=', '/login?next=%2F%2Fexample.com', '/login?next=%2Fa&next=%2Fb']) {
      const { status, html } = await new Browser().open(path);
      expect(status).toBe(200);
      expect(nextField(html)).toBe('');
      expect(new Set(accountLinks(html))).toEqual(new Set(['/login', '/signup']));
    }
  });

  test('como texto, sem virar HTML', async () => {
    const { html } = await new Browser().open(`/login?next=${encodeURIComponent('/x?"><b>oi</b>')}`);

    expect(html).not.toContain('<b>oi</b>');
  });
});

describe('não leva a outro site: vale o destino padrão do papel', () => {
  test.each(['', ...outside])('entrada com next %j', async (next) => {
    const { email, password } = await logInOrganizer();

    const page = await new Browser().submit('/login', { email, password, next });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/organizer/events');
  });

  test.each(['', ...outside])('cadastro com next %j', async (next) => {
    const { page } = await signUpParticipant({ next });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/');
  });
});

describe('formulário enviado a uma área sem sessão válida: entrada, com a página do formulário', () => {
  const formPage = '/organizer/events?x=1';
  const toLogIn = `/login?next=${encodeURIComponent(formPage)}`;

  test('visitante', async () => {
    const page = await new Browser().submit('/organizer/events', { name: 'x' }, { referer: `${webUrl()}${formPage}` });

    expect(page.status).toBe(303);
    expect(page.location).toBe(toLogIn);
  });

  test('sessão vencida', async () => {
    const { id, browser } = await logInOrganizer();
    await database.query("update sessions set expires_at = now() - interval '1 second' where account_id = $1", [id]);

    const page = await browser.submit('/organizer/events', { name: 'x' }, { referer: `${webUrl()}${formPage}` });

    expect(page.status).toBe(303);
    expect(page.location).toBe(toLogIn);
  });

  test.each([
    ['sem Referer', undefined],
    ['com Referer que não é endereço', 'nada'],
  ])('%s: sem next', async (_case, referer) => {
    const page = await new Browser().submit('/organizer/events', { name: 'x' }, referer === undefined ? {} : { referer });

    expect(page.status).toBe(303);
    expect(page.location).toBe('/login');
  });

  // F03 spec, A27: the form of another site is refused before the session (tests/feature/origin.spec.ts).
  test('com Referer de outro site: a recusa da origem, e não a entrada', async () => {
    const page = await new Browser().submit(
      '/organizer/events',
      { name: 'x' },
      { referer: 'https://example.com/organizer/events' },
    );

    expect(page.status).toBe(403);
    expect(page.location).toBeNull();
  });
});

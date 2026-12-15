import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer, signUpParticipant } from '../../_shared/accounts.js';
import { Browser, type Page } from '../../_shared/browser.js';
import { createTestPool } from '../../_shared/database.js';
import { createEvent, publishEvent, startingIn, type TestEvent } from '../../_shared/events.js';
import { callApi, purchaseOk, ticketStatusOf, waitForStatus } from '../../_shared/partner-api.js';
import { webUrl } from '../../_shared/stack.js';

const allowed = 'Entrada liberada';
const started = 'O evento já começou e não pode mais ser editado.';

/** A new event of the organizer of `browser`, already published. */
async function publishedEvent(browser: Browser, startsAt?: string): Promise<TestEvent> {
  const event = await createEvent(browser, startsAt === undefined ? {} : { startsAt });
  await publishEvent(browser, event);
  return event;
}

/** A ticket bought through the API with the card that the gateway approves, already confirmed. */
async function confirmedTicket(eventId: string): Promise<Readonly<{ ticketId: string; code: string }>> {
  const since = Date.now();
  const { ticketId, code } = await purchaseOk(eventId);
  await waitForStatus(ticketId, 'confirmed', { since });
  return { ticketId, code };
}

/** The check-in through the form of the management page, with the address of the page as the browser would send it. */
function checkIn(browser: Browser, event: TestEvent, code: string): Promise<Page> {
  return browser.submit(`${event.path}/check-ins`, { code });
}

async function checkedInOf(ticketId: string): Promise<unknown> {
  const { status, body } = await callApi('GET', `/api/partner/tickets/${ticketId}`);
  expect(status).toBe(200);
  return (body as { checkedIn: unknown }).checkedIn;
}

/** The section "Check-in" of the management page, or `''` if there is none. */
function checkInSection({ html }: Page): string {
  const start = html.indexOf('<section class="check-in"');
  return start === -1 ? '' : html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
}

describe('o campo de check-in na página de gestão (A1, A2)', () => {
  test('no publicado: a seção, antes de "Editar evento", com o formulário que envia o código', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);

    const page = await browser.open(event.path);

    expect(page.status).toBe(200);
    const section = checkInSection(page);
    expect(section).toContain('<h2 id="check-in-title">Check-in</h2>');
    expect(section).toContain(`<form method="post" action="${event.path}/check-ins">`);
    expect(section).toContain('<label for="code">Código do ingresso</label>');
    const input = /<input [^>]*name="code"[^>]*>/.exec(section)?.[0] ?? '';
    for (const attribute of ['required', 'autocomplete="off"', 'autocapitalize="characters"', 'spellcheck="false"']) {
      expect(input).toContain(attribute);
    }
    for (const attribute of ['maxlength', 'pattern', 'autofocus']) {
      expect(input).not.toContain(attribute);
    }
    expect(section).toContain('Fazer check-in</button>');
    expect(section).not.toContain(allowed);
    expect(page.html.indexOf(section)).toBeLessThan(page.html.indexOf('<h2>Editar evento</h2>'));
  });

  test('no rascunho, a seção não aparece', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);

    const page = await browser.open(event.path);

    expect(page.status).toBe(200);
    expect(checkInSection(page)).toBe('');
    expect(page.html).not.toContain(`${event.path}/check-ins`);
  });
});

describe('entrada liberada (M1)', () => {
  test('o código exato de um confirmado: 303 para a gestão, que mostra a mensagem e o código; na API, checkedIn', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);

    const page = await checkIn(browser, event, code);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${event.path}?checked-in=${ticketId}`);
    const managed = await browser.open(page.location ?? '');
    expect(managed.status).toBe(200);
    const section = checkInSection(managed);
    expect(section).toContain(`<p class="notice" role="status">${allowed}</p>`);
    expect(section).toContain(`Código: ${code}`);
    expect(/<input [^>]*name="code"[^>]*>/.exec(section)?.[0]).toContain('autofocus');
    expect(await checkedInOf(ticketId)).toBe(true);
  });

  test('o F5 na página depois da entrada repete a mensagem, sem reenviar o código', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    const { location } = await checkIn(browser, event, code);

    const pages = [await browser.open(location ?? ''), await browser.open(location ?? '')];

    for (const page of pages) {
      expect(checkInSection(page)).toContain(allowed);
      expect(checkInSection(page)).toContain(`Código: ${code}`);
    }
    expect(await checkedInOf(ticketId)).toBe(true);
  });
});

describe('evento que já começou (M10)', () => {
  test('a página mostra o check-in no lugar da edição, e o código de um confirmado libera a entrada', async () => {
    const { browser } = await logInOrganizer();
    const startsAt = Date.now() + 6000;
    const event = await publishedEvent(browser, startingIn(6));
    const { ticketId, code } = await confirmedTicket(event.id);
    await sleep(Math.max(0, startsAt - Date.now()) + 1500);
    const before = await browser.open(event.path);
    expect(before.html).toContain(started);
    expect(checkInSection(before)).toContain(`<form method="post" action="${event.path}/check-ins">`);

    const page = await checkIn(browser, event, code);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${event.path}?checked-in=${ticketId}`);
    const managed = await browser.open(page.location ?? '');
    expect(checkInSection(managed)).toContain(allowed);
    expect(managed.html).toContain(started);
    expect(managed.html).not.toContain(`<form method="post" action="${event.path}">`);
    expect(await checkedInOf(ticketId)).toBe(true);
  });
});

describe('?checked-in= que não é de uma entrada deste evento (M15, A4)', () => {
  test('id de outro evento, inexistente, mal formado ou de ingresso sem check-in: a página sem resultado', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const other = await publishedEvent(browser);
    const elsewhere = await confirmedTicket(other.id);
    expect((await checkIn(browser, other, elsewhere.code)).status).toBe(303);
    const notCheckedIn = await confirmedTicket(event.id);

    for (const id of [
      elsewhere.ticketId,
      'tkt_naoexiste0000000',
      'abc',
      '%00',
      notCheckedIn.ticketId,
      `${notCheckedIn.ticketId}&checked-in=${elsewhere.ticketId}`,
    ]) {
      const page = await browser.open(`${event.path}?checked-in=${id}`);

      expect(page.status, id).toBe(200);
      expect(page.html, id).not.toContain(allowed);
      expect(page.html, id).not.toContain('Código: ');
      expect(page.html, id).not.toContain(elsewhere.code);
      expect(checkInSection(page), id).toContain(`<form method="post" action="${event.path}/check-ins">`);
    }
    expect(await checkedInOf(notCheckedIn.ticketId)).toBe(false);
  });
});

test('GET no endereço do envio leva à página de gestão (M16, A5)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);

  const page = await browser.open(`${event.path}/check-ins`);

  expect(page.status).toBe(303);
  expect(page.location).toBe(event.path);
});

const database = createTestPool();

const messages = {
  invalid: 'Ingresso inválido para este evento',
  notConfirmed: 'Ingresso não confirmado',
  alreadyUsed: 'Ingresso já utilizado',
};

async function checkedInAtOf(ticketId: string): Promise<Date | null> {
  const { rows } = await database.query<{ checked_in_at: Date | null }>(
    'select checked_in_at from tickets where id = $1',
    [ticketId],
  );
  return rows[0]?.checked_in_at ?? null;
}

/**
 * A refusal: 422 with the management page of the event, the message as an error, the code below it, and the field with
 * what was typed, focused for the next code (A3, A4 of the spec).
 */
function expectRefusal(page: Page, message: string, code: string): void {
  expect(page.status).toBe(422);
  expect(page.html).toContain('<h1>Jazz no Porto</h1>');
  const section = checkInSection(page);
  expect(section).toContain(`<p class="error" role="alert">${message}</p>`);
  expect(section).toContain(`<p>Código: ${code}</p>`);
  expect(section).not.toContain(allowed);
  const input = /<input [^>]*name="code"[^>]*>/.exec(section)?.[0] ?? '';
  expect(input).toContain(`value="${code}"`);
  expect(input).toContain('autofocus');
  for (const other of Object.values(messages).filter((text) => text !== message)) {
    expect(section).not.toContain(other);
  }
}

describe('ingresso já utilizado (M2)', () => {
  test('o mesmo código de novo: 422, a mensagem e o código; a hora do check-in não muda', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    expect((await checkIn(browser, event, code)).status).toBe(303);
    const checkedInAt = await checkedInAtOf(ticketId);
    expect(checkedInAt).not.toBeNull();

    const page = await checkIn(browser, event, code);

    expectRefusal(page, messages.alreadyUsed, code);
    expect(await checkedInAtOf(ticketId)).toEqual(checkedInAt);
    expect(await checkedInOf(ticketId)).toBe(true);
  });
});

describe('ingresso não confirmado (M4, M5)', () => {
  test('pendente, pelo final lento: 422, e o ingresso continua pendente e sem check-in', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await purchaseOk(event.id, { card: '4000000000000003' });

    const page = await checkIn(browser, event, code);

    expect(await ticketStatusOf(ticketId)).toBe('pending');
    expectRefusal(page, messages.notConfirmed, code);
    expect(await checkedInOf(ticketId)).toBe(false);
  });

  test('recusado: 422, e o ingresso continua sem check-in', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const since = Date.now();
    const { ticketId, code } = await purchaseOk(event.id, { card: '4000000000000002' });
    await waitForStatus(ticketId, 'declined', { since });

    const page = await checkIn(browser, event, code);

    expectRefusal(page, messages.notConfirmed, code);
    expect(await checkedInOf(ticketId)).toBe(false);
  });
});

test('código bem formado que não existe: 422, ingresso inválido (M6)', async () => {
  const { browser } = await logInOrganizer();
  const event = await publishedEvent(browser);

  const page = await checkIn(browser, event, 'ZZZZZZZZ');

  expectRefusal(page, messages.invalid, 'ZZZZZZZZ');
});

describe('ingresso de outro evento (M7)', () => {
  test('do mesmo organizador ou de outro, em qualquer situação: 422, ingresso inválido, e o ingresso não muda', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const sameOrganizer = await publishedEvent(browser);
    const used = await confirmedTicket(sameOrganizer.id);
    expect((await checkIn(browser, sameOrganizer, used.code)).status).toBe(303);
    const unused = await confirmedTicket(sameOrganizer.id);
    const other = await logInOrganizer();
    const otherEvent = await publishedEvent(other.browser);
    const since = Date.now();
    const declined = await purchaseOk(otherEvent.id, { card: '4000000000000002' });
    const pending = await purchaseOk(otherEvent.id, { card: '4000000000000003' });
    await waitForStatus(declined.ticketId, 'declined', { since });
    const tickets = [
      { ...used, checkedIn: true },
      { ...unused, checkedIn: false },
      { ...pending, checkedIn: false },
      { ...declined, checkedIn: false },
    ];

    const pages = [];
    for (const { code } of tickets) {
      pages.push(await checkIn(browser, event, code));
    }

    expect(await ticketStatusOf(pending.ticketId)).toBe('pending');
    for (const [index, { ticketId, code, checkedIn }] of tickets.entries()) {
      expectRefusal(pages[index] as Page, messages.invalid, code);
      expect(await checkedInOf(ticketId), code).toBe(checkedIn);
    }
  });
});

describe('código fora do formato (M8, A7)', () => {
  test.each([
    ['vazio', ''],
    ['só espaços', '   '],
    ['espaço no meio', 'ABCD EFGH'],
    ['tamanho 4', 'ABCD'],
    ['tamanho 9', 'ABCDEFGHJ'],
    ['letra fora do alfabeto', 'OOOOOOOO'],
    ['caractere nulo', 'ABCD\u0000EFG'],
    ['caractere de controle', 'ABCDEFG\u0007'],
  ])('%s: 422, ingresso inválido', async (_case, typed) => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);

    const page = await checkIn(browser, event, typed);

    expect(page.status).toBe(422);
    const section = checkInSection(page);
    expect(section).toContain(`<p class="error" role="alert">${messages.invalid}</p>`);
    expect(section).not.toContain(allowed);
    expect(/<input [^>]*name="code"[^>]*>/.exec(section)?.[0]).toContain('autofocus');
    if (typed.trim() === '') {
      expect(section).not.toContain('Código: ');
    } else {
      expect(section).toContain(`<p>Código: ${typed}</p>`);
    }
  });

  test('com HTML: o que foi digitado aparece como texto, escapado, na linha do código e no campo', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const typed = '<b>ZZZZZZZZ</b>"><script>alert(1)</script>';

    const page = await checkIn(browser, event, typed);

    expect(page.status).toBe(422);
    const section = checkInSection(page);
    expect(section).toContain(`<p class="error" role="alert">${messages.invalid}</p>`);
    const escaped = '&lt;B&gt;ZZZZZZZZ&lt;/B&gt;&#34;&gt;&lt;SCRIPT&gt;ALERT(1)&lt;/SCRIPT&gt;';
    expect(section).toContain(`<p>Código: ${escaped}</p>`);
    expect(section).toContain('value="&lt;b&gt;ZZZZZZZZ&lt;/b&gt;&#34;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"');
    expect(page.html).not.toMatch(/<b>ZZZZZZZZ|<script>alert/i);
  });
});

describe('minúsculas e espaços nas pontas (M9, A6)', () => {
  test('confirmado: entrada liberada, com o código em maiúsculas; de novo: já utilizado', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const { ticketId, code } = await confirmedTicket(event.id);
    const typed = `  ${code.toLowerCase()}  `;

    const page = await checkIn(browser, event, typed);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${event.path}?checked-in=${ticketId}`);
    const managed = await browser.open(page.location ?? '');
    expect(checkInSection(managed)).toContain(allowed);
    expect(checkInSection(managed)).toContain(`<p>Código: ${code}</p>`);
    expect(await checkedInOf(ticketId)).toBe(true);

    const again = await checkIn(browser, event, `\t${code.toLowerCase()} `);

    expect(again.status).toBe(422);
    const section = checkInSection(again);
    expect(section).toContain(`<p class="error" role="alert">${messages.alreadyUsed}</p>`);
    expect(section).toContain(`<p>Código: ${code}</p>`);
  });

  test('pendente e recusado: ingresso não confirmado, com o código em maiúsculas', async () => {
    const { browser } = await logInOrganizer();
    const event = await publishedEvent(browser);
    const since = Date.now();
    const pending = await purchaseOk(event.id, { card: '4000000000000003' });
    const declined = await purchaseOk(event.id, { card: '4000000000000002' });

    const pendingPage = await checkIn(browser, event, ` ${pending.code.toLowerCase()} `);
    expect(await ticketStatusOf(pending.ticketId)).toBe('pending');
    await waitForStatus(declined.ticketId, 'declined', { since });
    const declinedPage = await checkIn(browser, event, `${declined.code.toLowerCase()}  `);

    for (const [page, { ticketId, code }] of [
      [pendingPage, pending],
      [declinedPage, declined],
    ] as const) {
      expect(page.status, code).toBe(422);
      const section = checkInSection(page);
      expect(section, code).toContain(`<p class="error" role="alert">${messages.notConfirmed}</p>`);
      expect(section, code).toContain(`<p>Código: ${code}</p>`);
      expect(await checkedInOf(ticketId), code).toBe(false);
    }
  });
});

describe('envio direto a um rascunho (M11, A1)', () => {
  test('qualquer código: 422, ingresso inválido, na seção que só aparece com o resultado; nada muda', async () => {
    const { browser } = await logInOrganizer();
    const draft = await createEvent(browser);
    const published = await publishedEvent(browser);
    const elsewhere = await confirmedTicket(published.id);

    for (const code of ['ZZZZZZZZ', elsewhere.code]) {
      const page = await checkIn(browser, draft, code);

      expectRefusal(page, messages.invalid, code);
      expect(checkInSection(page), code).toContain(`<form method="post" action="${draft.path}/check-ins">`);
      expect(page.html, code).toContain('<h2>Editar evento</h2>');
    }
    expect(await checkedInOf(elsewhere.ticketId)).toBe(false);
    expect(checkInSection(await browser.open(draft.path))).toBe('');
  });
});

describe('acesso (M12, M13, M14, A8)', () => {
  const eventData = { name: 'Porta alheia', venue: 'Bar alheio', price: '123,45' };
  const refusedOrigin = 'Envio recusado: o formulário não veio de uma página da Catraca.';

  /** A published event of an organizer of its own, with a confirmed ticket that nobody has checked in. */
  async function guardedTicket(): Promise<Readonly<{ owner: Browser; event: TestEvent; ticketId: string; code: string }>> {
    const { browser: owner } = await logInOrganizer();
    const event = await createEvent(owner, eventData);
    await publishEvent(owner, event);
    return { owner, event, ...(await confirmedTicket(event.id)) };
  }

  function expectNoEventData({ html }: Page, code: string): void {
    for (const text of [...Object.values(eventData), code]) {
      expect(html).not.toContain(text);
    }
  }

  /** Nothing changed in the ticket, and the owner still lets it in. */
  async function expectUntouched(owner: Browser, event: TestEvent, ticketId: string, code: string): Promise<void> {
    expect(await checkedInAtOf(ticketId)).toBeNull();
    expect(await checkedInOf(ticketId)).toBe(false);
    expect((await checkIn(owner, event, code)).location).toBe(`${event.path}?checked-in=${ticketId}`);
  }

  test('outro organizador: 404, a mesma página do evento que não existe, com qualquer código, mesmo um válido dele', async () => {
    const { owner, event, ticketId, code } = await guardedTicket();
    const { browser } = await logInOrganizer();
    const ownEvent = await publishedEvent(browser);
    const own = await confirmedTicket(ownEvent.id);
    const missing = await browser.open('/organizer/events/evt_naoexiste0000000');

    for (const typed of [code, code.toLowerCase(), own.code, 'ZZZZZZZZ', '']) {
      const page = await browser.submit(`${event.path}/check-ins`, { code: typed }, { referer: `${webUrl()}${event.path}` });

      expect(page.status, typed).toBe(404);
      expect(page.html, typed).toContain('Página não encontrada.');
      expect(page.html, typed).toBe(missing.html);
      expectNoEventData(page, code);
    }
    expect(await checkedInAtOf(own.ticketId)).toBeNull();
    await expectUntouched(owner, event, ticketId, code);
  });

  test.each([
    ['que não existe', 'evt_naoexiste0000000'],
    ['sem o formato', 'evt_x'],
    ['com caractere nulo', '%00'],
    ['com mais de 100 caracteres', 'x'.repeat(150)],
  ])('id %s: 404, com o código válido de um evento do próprio organizador', async (_case, id) => {
    const { owner, event, ticketId, code } = await guardedTicket();

    const page = await owner.submit(`/organizer/events/${id}/check-ins`, { code });

    expect(page.status).toBe(404);
    expect(page.html).toContain('Página não encontrada.');
    expectNoEventData(page, code);
    await expectUntouched(owner, event, ticketId, code);
  });

  test('participante: 403 da área, sem dado do evento', async () => {
    const { owner, event, ticketId, code } = await guardedTicket();
    const { browser } = await signUpParticipant();

    const page = await browser.submit(`${event.path}/check-ins`, { code }, { referer: `${webUrl()}${event.path}` });

    expect(page.status).toBe(403);
    expect(page.html).toContain('Esta área é só para organizadores.');
    expectNoEventData(page, code);
    await expectUntouched(owner, event, ticketId, code);
  });

  test('visitante, ou sessão que não vale: 303 para a entrada, que volta à página do formulário (Referer)', async () => {
    const { owner, event, ticketId, code } = await guardedTicket();
    const stale = new Browser();
    stale.setCookie('catraca_session', 'sessao-que-nao-existe');

    for (const browser of [new Browser(), stale]) {
      const fromPage = await browser.submit(`${event.path}/check-ins`, { code }, { referer: `${webUrl()}${event.path}` });
      const withoutReferer = await browser.submit(`${event.path}/check-ins`, { code });

      expect(fromPage.status).toBe(303);
      expect(fromPage.location).toBe(`/login?next=${encodeURIComponent(event.path)}`);
      expect(withoutReferer.status).toBe(303);
      expect(withoutReferer.location).toBe('/login');
      for (const page of [fromPage, withoutReferer]) {
        expectNoEventData(page, code);
      }
    }
    await expectUntouched(owner, event, ticketId, code);
  });

  test('envio de outro site: 403 da origem para qualquer um, antes da sessão, do papel e do evento', async () => {
    const { owner, event, ticketId, code } = await guardedTicket();
    const browsers = {
      dono: owner,
      'outro organizador': (await logInOrganizer()).browser,
      participante: (await signUpParticipant()).browser,
      visitante: new Browser(),
    };

    for (const [who, browser] of Object.entries(browsers)) {
      const page = await browser.submit(`${event.path}/check-ins`, { code }, { origin: 'http://outro.example' });

      expect(page.status, who).toBe(403);
      expect(page.html, who).toContain(refusedOrigin);
      expect(page.html, who).not.toContain(allowed);
      expectNoEventData(page, code);
    }
    await expectUntouched(owner, event, ticketId, code);
  });
});

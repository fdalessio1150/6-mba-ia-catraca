import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createEvent, eventFields, startingIn } from '../../_shared/events.js';

const warning = 'Depois de publicado, o evento não volta a rascunho, e a data e o local não mudam mais.';
const locked = 'Para mudar a data ou o local, cancele este evento e crie outro.';
const startInPast = 'A data de início precisa estar no futuro.';
const priceMessage = 'O preço precisa ser maior que zero, até R$ 1.000.000,00. Exemplo: 10,50.';
const publishButton = 'name="intent" value="publish"';

/** The saved data at the top of the management page, before the edit form. */
function savedData({ html }: Page): string {
  const start = html.indexOf('<main');
  const end = html.indexOf('<h2>Editar evento</h2>');
  if (start === -1 || end === -1) {
    throw new Error(`Not a management page:\n${html}`);
  }
  return html.slice(start, end);
}

/** The edit form of the management page. */
function editForm({ html }: Page): string {
  return html.slice(html.indexOf('<h2>Editar evento</h2>'));
}

async function publish(browser: Browser, path: string): Promise<Page> {
  const page = await browser.submit(`${path}/publication`);
  if (page.status !== 303) {
    throw new Error(`The event was not published: ${page.status}\n${page.html}`);
  }
  return page;
}

describe('o botão "Publicar" da página de gestão', () => {
  test('aparece no rascunho depois de "Salvar alterações", que é o do Enter', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const form = editForm(await browser.open(path));

    const save = form.indexOf('Salvar alterações</button>');
    const publishAt = form.indexOf(publishButton);
    expect(save).toBeGreaterThan(-1);
    expect(publishAt).toBeGreaterThan(save);
  });

  test('salva o que está no formulário e leva à confirmação, que mostra os dados enviados; continua rascunho', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);
    const sent = { ...eventFields, name: 'Pronto para publicar', price: '120,00', intent: 'publish' };

    const page = await browser.submit(path, sent);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${path}/publication`);
    const confirmation = await browser.open(`${path}/publication`);
    expect(confirmation.status).toBe(200);
    for (const text of [warning, 'Pronto para publicar', '31/01/2099 às 21:00', 'Bar do Porto', '<dd>50</dd>', 'R$ 120,00']) {
      expect(confirmation.html).toContain(text);
    }
    expect(confirmation.html).toContain(`<form method="post" action="${path}/publication">`);
    expect(confirmation.html).toContain(`href="${path}"`);
    const saved = savedData(await browser.open(path));
    expect(saved).toContain('Rascunho');
    expect(saved).toContain('R$ 120,00');
  });

  test('com campo inválido, nem salva nem chega à confirmação', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(path, { ...eventFields, name: 'Outro', price: '0', intent: 'publish' });

    expect(page.status).toBe(422);
    expect(page.html).toContain(priceMessage);
    expect(page.html).not.toContain(warning);
    const saved = savedData(await browser.open(path));
    expect(saved).toContain('Rascunho');
    expect(saved).toContain('R$ 100,00');
    expect(saved).not.toContain('Outro');
  });

  test('com outro valor em intent, só salva', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const page = await browser.submit(path, { ...eventFields, intent: 'outra' });

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${path}?notice=saved`);
  });
});

describe('a confirmação publica', () => {
  test('volta à gestão com o aviso, "Publicado", sem o botão e com data e local como texto; a lista mostra "Publicado"', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { name: 'Show confirmado' });

    const page = await browser.submit(`${path}/publication`);

    expect(page.status).toBe(303);
    expect(page.location).toBe(`${path}?notice=published`);
    const managed = await browser.open(page.location ?? '');
    expect(managed.status).toBe(200);
    expect(managed.html).toContain('<p class="notice" role="status">Evento publicado.</p>');
    expect(savedData(managed)).toContain('Publicado');
    const form = editForm(managed);
    expect(form).toContain(locked);
    expect(form).toContain('31/01/2099 às 21:00');
    expect(form).toContain('Bar do Porto');
    expect(form).not.toContain('name="startsAt"');
    expect(form).not.toContain('name="venue"');
    expect(form).not.toContain(publishButton);
    expect(managed.html).not.toContain(`${path}/publication`);
    const list = await browser.open('/organizer/events');
    expect(list.html).toMatch(new RegExp(`href="${path}">Show confirmado</a>[\\s\\S]*?Publicado`));
  });

  test('a data salva que já passou não se publica: 422 na gestão, com a mensagem, e continua rascunho', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { startsAt: startingIn(2) });
    await sleep(3000);

    const confirmation = await browser.open(`${path}/publication`);
    expect(confirmation.status).toBe(422);
    expect(confirmation.html).toContain(startInPast);
    expect(confirmation.html).toContain(`<form method="post" action="${path}">`);
    expect(confirmation.html).not.toContain('Confirmar publicação');
    expect(savedData(confirmation)).toContain('Rascunho');

    const page = await browser.submit(`${path}/publication`);

    expect(page.status).toBe(422);
    expect(page.html).toContain(startInPast);
    expect(page.html).toContain(`<form method="post" action="${path}">`);
    expect(savedData(page)).toContain('Rascunho');
    expect(savedData(await browser.open(path))).toContain('Rascunho');
  });
});

describe('publicado: confirmar de novo não muda nada', () => {
  test('outra confirmação responde como a primeira; abrir a confirmação leva à gestão', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);
    await publish(browser, path);

    const again = await browser.submit(`${path}/publication`);
    const opened = await browser.open(`${path}/publication`);

    expect(again.status).toBe(303);
    expect(again.location).toBe(`${path}?notice=published`);
    expect(opened.status).toBe(303);
    expect(opened.location).toBe(path);
    expect(savedData(await browser.open(path))).toContain('Publicado');
  });

  test('duas confirmações ao mesmo tempo: as duas respondem como a primeira', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);

    const pages = await Promise.all([browser.submit(`${path}/publication`), browser.submit(`${path}/publication`)]);

    expect(pages.map(({ status, location }) => [status, location])).toEqual([
      [303, `${path}?notice=published`],
      [303, `${path}?notice=published`],
    ]);
    expect(savedData(await browser.open(path))).toContain('Publicado');
  });

  test('mesmo depois do início, confirmar de novo responde como a primeira vez', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { startsAt: startingIn(2) });
    await publish(browser, path);
    await sleep(3000);

    const again = await browser.submit(`${path}/publication`);

    expect(again.status).toBe(303);
    expect(again.location).toBe(`${path}?notice=published`);
  });
});

test('publicado: salvar sem data e local mantém os salvos', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);
  await publish(browser, path);

  const page = await browser.submit(path, { name: 'Novo nome', capacity: '80', price: '150,00' });

  expect(page.status).toBe(303);
  expect(page.location).toBe(`${path}?notice=saved`);
  const saved = savedData(await browser.open(path));
  for (const text of ['Novo nome', 'Publicado', '31/01/2099 às 21:00', 'Bar do Porto', '<dd>80</dd>', 'R$ 150,00']) {
    expect(saved).toContain(text);
  }
});

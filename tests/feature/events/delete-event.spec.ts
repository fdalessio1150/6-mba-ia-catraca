import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import type { Browser, Page } from '../../_shared/browser.js';
import { createEvent } from '../../_shared/events.js';

const deleted = '<p class="notice" role="status">Rascunho excluído.</p>';
const refused = 'Evento publicado não pode ser excluído.';

/** The saved data at the top of the management page, before the edit form. */
function savedData({ html }: Page): string {
  const start = html.indexOf('<main');
  const end = html.indexOf('<h2>Editar evento</h2>');
  if (start === -1 || end === -1) {
    throw new Error(`Not a management page:\n${html}`);
  }
  return html.slice(start, end);
}

async function publish(browser: Browser, path: string): Promise<void> {
  const page = await browser.submit(`${path}/publication`);
  if (page.status !== 303) {
    throw new Error(`The event was not published: ${page.status}\n${page.html}`);
  }
}

describe('rascunho', () => {
  test('a gestão leva à confirmação, que mostra o nome e envia a exclusão', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { name: 'Sobrou' });

    const managed = await browser.open(path);
    const confirmation = await browser.open(`${path}/deletion`);

    expect(managed.html).toContain(`href="${path}/deletion"`);
    expect(confirmation.status).toBe(200);
    expect(confirmation.html).toContain('<dd>Sobrou</dd>');
    expect(confirmation.html).toContain(`<form method="post" action="${path}/deletion">`);
    expect(confirmation.html).toContain(`href="${path}"`);
  });

  test('confirmar apaga: volta à lista com o aviso, sem o evento, e a gestão dele dá 404', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { name: 'Vai sumir' });

    const page = await browser.submit(`${path}/deletion`);

    expect(page.status).toBe(303);
    expect(page.location).toBe('/organizer/events?notice=deleted');
    const list = await browser.open(page.location ?? '');
    expect(list.status).toBe(200);
    expect(list.html).toContain(deleted);
    expect(list.html).not.toContain('Vai sumir');
    const managed = await browser.open(path);
    expect(managed.status).toBe(404);
    expect(managed.html).toContain('Página não encontrada.');
  });

  test('o segundo envio de um clique duplo dá 404', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);
    await browser.submit(`${path}/deletion`);

    const again = await browser.submit(`${path}/deletion`);

    expect(again.status).toBe(404);
    expect(again.html).toContain('Página não encontrada.');
  });

  test('a lista sem o aviso, com outro ou com o de outra página, não mostra aviso nenhum', async () => {
    const { browser } = await logInOrganizer();

    for (const notice of ['', '?notice=outro', '?notice=created', '?notice=saved', '?notice=published']) {
      const path = `/organizer/events${notice}`;
      const page = await browser.open(path);
      expect(page.status).toBe(200);
      expect(page.html).not.toContain('Rascunho excluído.');
      expect(page.html).not.toContain('class="notice"');
    }
  });
});

test('a gestão com o aviso de exclusão não mostra aviso nenhum', async () => {
  const { browser } = await logInOrganizer();
  const { path } = await createEvent(browser);

  const page = await browser.open(`${path}?notice=deleted`);

  expect(page.status).toBe(200);
  expect(page.html).not.toContain('Rascunho excluído.');
  expect(page.html).not.toContain('class="notice"');
});

describe('publicado', () => {
  test('a gestão não oferece excluir, e abrir a confirmação leva a ela', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser);
    await publish(browser, path);

    const managed = await browser.open(path);
    const confirmation = await browser.open(`${path}/deletion`);

    expect(managed.html).not.toContain(`${path}/deletion`);
    expect(confirmation.status).toBe(303);
    expect(confirmation.location).toBe(path);
  });

  test('o envio direto é recusado: 422 na gestão, com a mensagem, e o evento continua', async () => {
    const { browser } = await logInOrganizer();
    const { path } = await createEvent(browser, { name: 'Fica' });
    await publish(browser, path);

    const page = await browser.submit(`${path}/deletion`);

    expect(page.status).toBe(422);
    expect(page.html).toContain(`<p class="error" role="alert">${refused}</p>`);
    expect(savedData(page)).toContain('Publicado');
    expect(page.html).not.toContain(`${path}/deletion`);
    const managed = await browser.open(path);
    expect(managed.status).toBe(200);
    expect(savedData(managed)).toContain('Fica');
    expect(managed.html).not.toContain(refused);
  });
});

test('excluir e publicar ao mesmo tempo: vale o primeiro a pegar a trava, nunca um 500', async () => {
  const { browser } = await logInOrganizer();

  for (let round = 0; round < 10; round += 1) {
    const { path } = await createEvent(browser);
    const [deletion, publication] = await Promise.all([
      browser.submit(`${path}/deletion`),
      browser.submit(`${path}/publication`),
    ]);
    const managed = await browser.open(path);
    const outcome = [deletion.status, publication.status, managed.status].join(' ');
    expect(['303 404 404', '422 303 200']).toContain(outcome);
  }
});

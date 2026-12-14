import { expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createEvent } from '../../_shared/events.js';

const emptyList = 'Você ainda não criou nenhum evento.';

test('sem nenhum evento, o aviso de lista vazia; os de outro organizador não aparecem', async () => {
  const other = await logInOrganizer();
  const { id } = await createEvent(other.browser, { name: 'Evento alheio', venue: 'Local alheio' });
  const { browser } = await logInOrganizer();

  const { status, html } = await browser.open('/organizer/events');

  expect(status).toBe(200);
  expect(html).toContain(emptyList);
  for (const text of [id, 'Evento alheio', 'Local alheio']) {
    expect(html).not.toContain(text);
  }
});

test('do criado por último para o mais antigo, só os próprios', async () => {
  const other = await logInOrganizer();
  const { browser } = await logInOrganizer();
  await createEvent(browser, { name: 'Primeiro', startsAt: '2099-03-01T20:00' });
  await createEvent(other.browser, { name: 'Alheio' });
  await createEvent(browser, { name: 'Segundo', startsAt: '2099-01-01T20:00' });
  await createEvent(browser, { name: 'Terceiro', startsAt: '2099-02-01T20:00' });

  const { html } = await browser.open('/organizer/events');

  expect([...html.matchAll(/>(Primeiro|Segundo|Terceiro|Alheio)<\/a>/g)].map(([, name]) => name)).toEqual([
    'Terceiro',
    'Segundo',
    'Primeiro',
  ]);
  expect(html).not.toContain(emptyList);
});

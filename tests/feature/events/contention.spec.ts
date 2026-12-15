import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { holdEventLock } from '../../_shared/event-lock.js';
import { createEvent, eventFields, publishEvent } from '../../_shared/events.js';

const message = 'Muita gente comprando este evento agora. Tente de novo em instantes.';

/** `act` runs while another connection holds the lock of the event, so it waits for it until the timeout of the database. */
async function whileLocked(eventId: string, act: () => Promise<{ status: number; html: string }>) {
  const lock = await holdEventLock(eventId);
  try {
    const started = Date.now();
    const page = await act();
    return { page, waited: Date.now() - started };
  } finally {
    await lock.release();
  }
}

describe('disputa pela trava do evento nas páginas do organizador (M29, A15)', () => {
  test('editar: 503 com a mensagem da disputa, e nada muda', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);

    const { page, waited } = await whileLocked(event.id, () =>
      browser.submit(event.path, { ...eventFields, name: 'Outro nome' }),
    );

    expect(page.status).toBe(503);
    expect(page.html).toContain(`>${message}</h1>`);
    expect(waited).toBeGreaterThanOrEqual(4500);
    expect((await browser.open(event.path)).html).not.toContain('Outro nome');
  });

  test('publicar: 503 com a mensagem da disputa, e continua rascunho', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);

    const { page } = await whileLocked(event.id, () => browser.submit(`${event.path}/publication`));

    expect(page.status).toBe(503);
    expect(page.html).toContain(`>${message}</h1>`);
    expect((await browser.open(`${event.path}/publication`)).status).toBe(200);
  });

  test('excluir: 503 com a mensagem da disputa, e o rascunho continua', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);

    const { page } = await whileLocked(event.id, () => browser.submit(`${event.path}/deletion`));

    expect(page.status).toBe(503);
    expect(page.html).toContain(`>${message}</h1>`);
    expect((await browser.open(event.path)).status).toBe(200);
  });

  test('solta a trava, o mesmo pedido funciona', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser);
    await whileLocked(event.id, () => browser.submit(`${event.path}/publication`));

    await publishEvent(browser, event);
  });
});

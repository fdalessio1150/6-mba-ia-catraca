import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createEvent, publishEvent, startingIn } from '../../_shared/events.js';
import { callApi, listOnSale } from '../../_shared/partner-api.js';

describe('GET /api/partner/events (M2 a M3)', () => {
  test('o publicado aparece com exatamente os cinco campos; rascunho fica fora', async () => {
    const { browser } = await logInOrganizer();
    const draft = await createEvent(browser, { name: 'Só rascunho' });
    const published = await createEvent(browser, { name: 'Já publicado', capacity: '2', price: '100,00' });
    await publishEvent(browser, published);

    const response = await callApi('GET', '/api/partner/events');
    const events = await listOnSale();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(events.find(({ id }) => id === draft.id)).toBeUndefined();
    expect(events.find(({ id }) => id === published.id)).toStrictEqual({
      id: published.id,
      name: 'Já publicado',
      startsAt: '2099-01-31T21:00:00-03:00',
      priceCents: 10000,
      availableSeats: 2,
    });
  });

  test('traz os eventos de todos os organizadores', async () => {
    const [one, other] = [await logInOrganizer(), await logInOrganizer()];
    const events = [await createEvent(one.browser), await createEvent(other.browser)];
    await publishEvent(one.browser, events[0]!);
    await publishEvent(other.browser, events[1]!);

    const listed = (await listOnSale()).map(({ id }) => id);

    expect(listed).toContain(events[0]!.id);
    expect(listed).toContain(events[1]!.id);
  });

  test('o publicado que já começou sai da lista (RN-05)', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser, { startsAt: startingIn(2) });
    await publishEvent(browser, event);
    expect((await listOnSale()).some(({ id }) => id === event.id)).toBe(true);

    await sleep(2500);

    expect((await listOnSale()).some(({ id }) => id === event.id)).toBe(false);
  });

  test('do início mais próximo ao mais distante, e depois pelo id', async () => {
    const { browser } = await logInOrganizer();
    const far = await createEvent(browser, { startsAt: '2099-06-01T21:00' });
    const near = await createEvent(browser, { startsAt: '2098-06-01T21:00' });
    const tied = [
      await createEvent(browser, { startsAt: '2098-09-01T21:00' }),
      await createEvent(browser, { startsAt: '2098-09-01T21:00' }),
      await createEvent(browser, { startsAt: '2098-09-01T21:00' }),
    ];
    for (const event of [far, near, ...tied]) {
      await publishEvent(browser, event);
    }

    const events = await listOnSale();

    const mine = events.map(({ id }) => id).filter((id) => [far, near, ...tied].some((event) => event.id === id));
    expect(mine).toEqual([near.id, ...tied.map(({ id }) => id).sort(), far.id]);
    // The whole list, with the events of the tests that run at the same time.
    for (const [index, event] of events.slice(1).entries()) {
      const before = events[index]!;
      const [a, b] = [Date.parse(before.startsAt), Date.parse(event.startsAt)];
      expect(b).toBeGreaterThanOrEqual(a);
      if (a === b) {
        expect(event.id > before.id).toBe(true);
      }
    }
  });
});

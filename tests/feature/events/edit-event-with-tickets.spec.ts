import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createTestPool } from '../../_shared/database.js';
import { createEvent, eventFields, publishEvent } from '../../_shared/events.js';
import { availableSeatsOf, listOnSale, purchase, purchaseOk, waitForStatus } from '../../_shared/partner-api.js';

const database = createTestPool();
const refusal =
  'A lotação não pode ser menor que 2: é o número de ingressos vendidos ou com pagamento em análise.';

/** A published event with `capacity` seats and two tickets: one pending for a long time, one confirmed or about to be. */
async function eventWithTwoTickets(capacity: string) {
  const { browser } = await logInOrganizer();
  const event = await createEvent(browser, { capacity });
  await publishEvent(browser, event);
  await purchaseOk(event.id, { card: '4000000000000001' });
  await purchaseOk(event.id, { card: '4000000000000003' });
  return { browser, event };
}

describe('lotação e vagas ocupadas (M25, M26)', () => {
  test('lotação menor que as ocupadas: 422 com a mensagem no campo da lotação, e nada muda', async () => {
    const { browser, event } = await eventWithTwoTickets('2');

    const page = await browser.submit(event.path, { ...eventFields, capacity: '1' });

    expect(page.status).toBe(422);
    expect(page.html).toContain(`<p class="error" id="capacity-error">${refusal}</p>`);
    expect(page.html).toContain('<h1>');
    expect((await browser.open(event.path)).html).toContain('<dd>2</dd>');
    expect(await availableSeatsOf(event.id)).toBe(0);
  });

  test('lotação igual às ocupadas é aceita, e a maior abre vagas na listagem', async () => {
    const { browser, event } = await eventWithTwoTickets('3');

    const equal = await browser.submit(event.path, { ...eventFields, capacity: '2' });
    expect(equal).toMatchObject({ status: 303, location: `${event.path}?notice=saved` });
    expect(await availableSeatsOf(event.id)).toBe(0);

    const bigger = await browser.submit(event.path, { ...eventFields, capacity: '10' });
    expect(bigger.status).toBe(303);
    expect(await availableSeatsOf(event.id)).toBe(8);
  });

  test('o ingresso recusado deixa de contar: a lotação desce até as ocupadas que sobraram (R08)', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser, { capacity: '2' });
    await publishEvent(browser, event);
    await purchaseOk(event.id, { card: '4000000000000003' });
    const declined = await purchaseOk(event.id, { card: '4000000000000002' });
    await waitForStatus(declined.ticketId, 'declined', { since: Date.now() });

    const page = await browser.submit(event.path, { ...eventFields, capacity: '1' });

    expect(page.status).toBe(303);
    expect(await availableSeatsOf(event.id)).toBe(0);
  });
});

describe('preço novo (M28)', () => {
  test('vale na listagem e nas compras seguintes; o ingresso já criado guarda o preço que tinha', async () => {
    const { browser } = await logInOrganizer();
    const event = await createEvent(browser, { capacity: '5', price: '100,00' });
    await publishEvent(browser, event);
    const before = await purchaseOk(event.id);

    const page = await browser.submit(event.path, { ...eventFields, capacity: '5', price: '150,00' });
    const after = await purchaseOk(event.id);

    expect(page.status).toBe(303);
    const listed = (await listOnSale()).find(({ id }) => id === event.id);
    expect(listed).toMatchObject({ priceCents: 15_000, availableSeats: 3 });
    const { rows } = await database.query<{ id: string; price_cents: number }>(
      'select id, price_cents from tickets where id = any($1)',
      [[before.ticketId, after.ticketId]],
    );
    expect(Object.fromEntries(rows.map(({ id, price_cents }) => [id, price_cents]))).toEqual({
      [before.ticketId]: 10_000,
      [after.ticketId]: 15_000,
    });
  });
});

describe('a edição da lotação e uma compra ao mesmo tempo (M27, R03, R07)', () => {
  test.each(Array.from({ length: 10 }, (_, index) => index + 1))(
    'rodada %i: ou a compra dá 202 e a edição 422, ou a edição grava e a compra dá 409; nunca passa da lotação',
    async () => {
      const { browser } = await logInOrganizer();
      const event = await createEvent(browser, { capacity: '2' });
      await publishEvent(browser, event);
      await purchaseOk(event.id, { card: '4000000000000003' });

      const [bought, edited] = await Promise.all([
        purchase(event.id),
        browser.submit(event.path, { ...eventFields, capacity: '1' }),
      ]);

      expect([bought.status, edited.status]).toSatisfy(
        ([purchaseStatus, editStatus]) =>
          (purchaseStatus === 202 && editStatus === 422) || (purchaseStatus === 409 && editStatus === 303),
      );
      const { rows } = await database.query<{ occupied: string; capacity: number }>(
        `select count(*) filter (where t.status in ('pending', 'confirmed')) as occupied, e.capacity
           from events e join tickets t on t.event_id = e.id where e.id = $1 group by e.capacity`,
        [event.id],
      );
      const [{ occupied, capacity }] = rows as [{ occupied: string; capacity: number }];
      expect(Number(occupied)).toBeLessThanOrEqual(capacity);
    },
  );
});

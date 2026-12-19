import { describe, expect, test } from 'vitest';
import { logInOrganizer } from '../../_shared/accounts.js';
import { createEvent, publishEvent, startingIn } from '../../_shared/events.js';
import { postOversized } from '../../_shared/oversized-body.js';
import { availableSeatsOf, callApi, partnerKey, purchase, purchaseOk } from '../../_shared/partner-api.js';
import { setTimeout as sleep } from 'node:timers/promises';

async function publishedEvent(chosen: Parameters<typeof createEvent>[1] = {}) {
  const { browser } = await logInOrganizer();
  const event = await createEvent(browser, chosen);
  await publishEvent(browser, event);
  return event;
}

describe('POST /api/partner/events/{eventId}/purchases (M6, M12)', () => {
  test('compra válida: 202 com os três campos, pendente na hora, e a vaga some da listagem', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const started = Date.now();
    const response = await purchase(event.id);

    expect(response.status).toBe(202);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(Object.keys(response.body as object).sort()).toEqual(['code', 'status', 'ticketId']);
    expect(response.body).toMatchObject({ status: 'pending' });
    const { ticketId, code } = response.body as { ticketId: string; code: string };
    expect(ticketId).toMatch(/^tkt_[\w-]{16}$/);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await availableSeatsOf(event.id)).toBe(4);
  });

  test('a mesma compra duas vezes cria dois ingressos', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const [first, second] = [await purchaseOk(event.id), await purchaseOk(event.id)];

    expect(first.ticketId).not.toBe(second.ticketId);
    expect(first.code).not.toBe(second.code);
    expect(await availableSeatsOf(event.id)).toBe(3);
  });
});

describe('esgotado (M5, M9)', () => {
  test('ocupadas = lotação: 409 sold_out, e o evento continua na listagem com 0', async () => {
    const event = await publishedEvent({ capacity: '2' });
    await purchaseOk(event.id, { card: '4000000000000001' });
    await purchaseOk(event.id, { card: '4000000000000003' });

    const response = await purchase(event.id);

    expect(response).toMatchObject({ status: 409, body: { error: 'sold_out' } });
    expect(await availableSeatsOf(event.id)).toBe(0);
  });

  test('o pendente de um final lento segura a vaga', async () => {
    const event = await publishedEvent({ capacity: '1' });
    await purchaseOk(event.id, { card: '4000000000000004' });

    expect(await purchase(event.id)).toMatchObject({ status: 409, body: { error: 'sold_out' } });
  });
});

describe('corpo inválido (M7, A3)', () => {
  test.each([
    ['sem o e-mail', { cardNumber: '4000000000000001' }],
    ['sem o cartão', { buyerEmail: 'a@example.com' }],
    ['e-mail mal formado', { buyerEmail: 'ana@', cardNumber: '4000000000000001' }],
    ['e-mail com mais de 254 caracteres', { buyerEmail: `${'a'.repeat(250)}@example.com`, cardNumber: '4000000000000001' }],
    ['cartão curto', { buyerEmail: 'a@example.com', cardNumber: '123' }],
    ['cartão com 17 dígitos', { buyerEmail: 'a@example.com', cardNumber: '40000000000000011' }],
    ['cartão com espaços', { buyerEmail: 'a@example.com', cardNumber: '4000 0000 0000 0001' }],
    ['cartão com traços', { buyerEmail: 'a@example.com', cardNumber: '4000-0000-0000-0001' }],
    ['cartão como número', { buyerEmail: 'a@example.com', cardNumber: 4000000000000001 }],
    ['e-mail como número', { buyerEmail: 1, cardNumber: '4000000000000001' }],
    ['lista', []],
    ['null', 'null'],
    ['texto entre aspas', '"texto"'],
    ['JSON quebrado', '{'],
    ['corpo vazio', ''],
  ])('%s: 422 invalid_request e nada gravado', async (_name, body) => {
    const event = await publishedEvent({ capacity: '5' });

    const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`, { body });

    expect(response).toMatchObject({ status: 422, body: { error: 'invalid_request' } });
    expect(await availableSeatsOf(event.id)).toBe(5);
  });

  test('sem corpo e sem Content-Type: 422', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`);

    expect(response).toMatchObject({ status: 422, body: { error: 'invalid_request' } });
  });

  test.each(['application/x-www-form-urlencoded', 'text/plain', 'application/xml'])(
    'Content-Type %s: 422, e não 415',
    async (contentType) => {
      const event = await publishedEvent({ capacity: '5' });

      const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`, {
        body: 'buyerEmail=a@example.com&cardNumber=4000000000000001',
        contentType,
      });

      expect(response).toMatchObject({ status: 422, body: { error: 'invalid_request' } });
      expect(await availableSeatsOf(event.id)).toBe(5);
    },
  );

  test('corpo acima do limite do Fastify (1 MiB): 422, e não 413', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const response = await postOversized(`/api/partner/events/${event.id}/purchases`, {
      'Content-Type': 'application/json',
      'X-Api-Key': partnerKey,
    });

    expect(response.status).toBe(422);
    expect(JSON.parse(response.text)).toEqual({ error: 'invalid_request' });
    expect(await availableSeatsOf(event.id)).toBe(5);
  });

  test('o e-mail vale como veio, e campo a mais é ignorado (A3, A4)', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`, {
      body: { buyerEmail: 'Ana.Maria@Example.COM', cardNumber: '4000000000000002', extra: true },
    });

    expect(response).toMatchObject({ status: 202 });
    expect(Object.keys(response.body as object).sort()).toEqual(['code', 'status', 'ticketId']);
  });

  test('o corpo é conferido antes do evento (C09): inexistente, rascunho e esgotado dão 422', async () => {
    const { browser } = await logInOrganizer();
    const draft = await createEvent(browser);
    const soldOut = await publishedEvent({ capacity: '1' });
    await purchaseOk(soldOut.id);

    for (const id of ['evt_naoexiste0000000', draft.id, soldOut.id]) {
      const response = await callApi('POST', `/api/partner/events/${id}/purchases`, {
        body: { buyerEmail: 'a@example.com', cardNumber: '123' },
      });
      expect(response, id).toMatchObject({ status: 422, body: { error: 'invalid_request' } });
    }
  });

  test('sem a chave, o corpo quebrado ainda é 401 (A2)', async () => {
    const event = await publishedEvent({ capacity: '5' });

    const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`, { key: undefined, body: '{' });

    expect(response).toMatchObject({ status: 401, body: { error: 'unauthorized' } });
  });
});

describe('evento que não está à venda (M8)', () => {
  test('inexistente, fora do formato, rascunho: 404 event_not_available', async () => {
    const { browser } = await logInOrganizer();
    const draft = await createEvent(browser);

    for (const id of [draft.id, 'evt_naoexiste0000000', 'xyz', '%00', 'tkt_aaaaaaaaaaaaaaaa']) {
      expect(await purchase(id), id).toMatchObject({ status: 404, body: { error: 'event_not_available' } });
    }
    expect(await availableSeatsOf(draft.id)).toBeUndefined();
  });

  test('o publicado que já começou (RN-05)', async () => {
    const event = await publishedEvent({ startsAt: startingIn(2) });
    expect(await purchase(event.id)).toMatchObject({ status: 202 });

    await sleep(2500);

    expect(await purchase(event.id)).toMatchObject({ status: 404, body: { error: 'event_not_available' } });
  });
});

describe('30 compras simultâneas não passam da lotação (M10, R07)', () => {
  test.each([1, 2, 3, 4, 5])('rodada %i: exatamente 5 × 202 e 25 × 409', async () => {
    const event = await publishedEvent({ capacity: '5', price: '10,00' });

    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, index) => purchase(event.id, { email: `carga${index}@example.com` })),
    );

    const statuses = responses.map(({ status }) => status);
    expect(statuses.filter((status) => status === 202)).toHaveLength(5);
    expect(statuses.filter((status) => status === 409)).toHaveLength(25);
    expect(await availableSeatsOf(event.id)).toBe(0);
  });
});

test('a rota exige a chave, também na compra', async () => {
  const event = await publishedEvent();

  const response = await callApi('POST', `/api/partner/events/${event.id}/purchases`, {
    key: undefined,
    body: { buyerEmail: 'a@example.com', cardNumber: '4000000000000001' },
  });

  expect(response).toMatchObject({ status: 401, body: { error: 'unauthorized' } });
  expect(await availableSeatsOf(event.id)).toBe(50);
});

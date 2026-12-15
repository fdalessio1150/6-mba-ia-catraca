import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from 'vitest';
import { describeError } from '@/describe-error.js';
import { createServer } from '@/in/http/server.js';
import { type PartnerApiHandlers, registerPartnerApi } from '@/in/http/partner-api/partner-api.routes.js';

test('o prazo do pedido (FST_ERR_HANDLER_TIMEOUT) na API é 500 internal_error, e o sinal do pedido é abortado (M14, A5)', async () => {
  const server = createServer({ handlerTimeoutMs: 50 }, describeError, { apiKey: 'chave' });
  let signal: AbortSignal | undefined;
  const slow = {
    handle: async (request: { signal: AbortSignal }) => {
      signal = request.signal;
      await sleep(300);
      return [];
    },
  };
  registerPartnerApi(server, { apiKey: 'chave' }, {
    listEvents: slow,
    purchaseTicket: slow,
    getTicket: slow,
  } as unknown as PartnerApiHandlers);

  const response = await server.inject({
    method: 'GET',
    url: '/api/partner/events',
    headers: { 'x-api-key': 'chave' },
  });

  expect(response.statusCode).toBe(500);
  expect(response.json()).toEqual({ error: 'internal_error' });
  expect(signal?.aborted).toBe(true);
  await server.close();
});

function listening() {
  const server = createServer({ handlerTimeoutMs: 1000 }, describeError, { apiKey: 'chave' });
  const handler = { handle: () => [] };
  registerPartnerApi(server, { apiKey: 'chave' }, {
    listEvents: handler,
    purchaseTicket: handler,
    getTicket: handler,
  } as unknown as PartnerApiHandlers);
  return server;
}

test.each([
  ['GET', '/api/partner/nada'],
  ['GET', '/api/partner/events/'],
  ['DELETE', '/api/partner/events'],
  ['GET', '/api/partner/%zz'],
  ['GET', '/api/partner/tickets/%zz'],
  ['GET', '/api/partner'],
  ['GET', '/api/partner/tickets/'],
  ['GET', '/api'],
  ['GET', '/api/'],
  ['GET', '/api/outro'],
  ['GET', '/api/outro/a/b'],
  ['POST', '/api/outro'],
  ['GET', '/api/%zz'],
])('%s %s: 401 sem a chave, 404 not_found com ela (M30)', async (method, url) => {
  const server = listening();

  const without = await server.inject({ method: method as 'GET', url });
  const withKey = await server.inject({ method: method as 'GET', url, headers: { 'x-api-key': 'chave' } });

  expect(without.statusCode).toBe(401);
  expect(without.json()).toEqual({ error: 'unauthorized' });
  expect(withKey.statusCode).toBe(404);
  expect(withKey.json()).toEqual({ error: 'not_found' });
  await server.close();
});

test.each(['/API', '/API/partner/events', '/apix'])('%s não é da API: segue a resposta das páginas (A21)', async (url) => {
  const server = listening();

  const response = await server.inject({ method: 'GET', url, headers: { 'x-api-key': 'chave' } });

  expect(response.statusCode).toBe(404);
  expect(response.json()).not.toEqual({ error: 'not_found' });
  await server.close();
});

test('endereço fora das três rotas com o corpo quebrado: 404, e não 422 (A21)', async () => {
  const server = listening();

  const response = await server.inject({
    method: 'POST',
    url: '/api/outro',
    headers: { 'x-api-key': 'chave', 'content-type': 'application/json' },
    payload: '{"buyerEmail":',
  });

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({ error: 'not_found' });
  await server.close();
});

test('endereço mal formado fora de /api/partner/ segue a página de 400 (spec da F02, A22)', async () => {
  const server = listening();

  const response = await server.inject({ method: 'GET', url: '/outra/%zz' });

  expect(response.statusCode).toBe(400);
  expect(response.headers['content-type']).toContain('text/html');
  await server.close();
});

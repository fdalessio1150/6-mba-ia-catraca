import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from 'vitest';
import { describeError } from '@/describe-error.js';
import { createServer } from '@/in/http/server.js';
import { type PartnerApiHandlers, registerPartnerApi } from '@/in/http/partner-api/partner-api.routes.js';

test('o prazo do pedido (FST_ERR_HANDLER_TIMEOUT) na API é 500 internal_error, e o sinal do pedido é abortado (M14, A5)', async () => {
  const server = createServer({ handlerTimeoutMs: 50 }, describeError);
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

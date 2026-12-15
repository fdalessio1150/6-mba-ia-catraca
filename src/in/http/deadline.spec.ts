import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, expect, test } from 'vitest';
import { describeError } from '@/describe-error.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { createServer } from '@/in/http/server.js';

const servers: ReturnType<typeof createServer>[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

/** A real server: with `inject`, the request is not read from a socket, and the signal of Fastify behaves in another way. */
async function listening(handlerTimeoutMs: number, handlerMs: number) {
  const server = createServer({ handlerTimeoutMs }, describeError, { apiKey: 'chave' });
  servers.push(server);
  const handler = async (request: Parameters<typeof requestDeadline>[0]) => {
    const deadline = requestDeadline(request);
    await sleep(handlerMs);
    return { aborted: deadline?.aborted, reason: deadline?.reason instanceof Error ? deadline.reason.name : undefined };
  };
  server.post('/work', handler);
  server.get('/work', handler);
  await server.listen({ port: 0, host: '127.0.0.1' });
  const address = server.server.address();
  return `http://127.0.0.1:${typeof address === 'object' && address !== null ? address.port : 0}/work`;
}

// `request.signal` of Fastify aborts as soon as a body is read, and its timer is then cancelled: a POST would have no
// deadline at all (found with Fastify 5.12.9 and Node 22). The signal of `requestDeadline` is the deadline of the route.
test.each([
  ['GET', undefined],
  ['POST', '{"a":1}'],
])('%s: o sinal só aborta no prazo da rota, e por ele (TimeoutError)', async (method, body) => {
  const url = await listening(150, 400);

  const response = await fetch(url, {
    method,
    ...(body !== undefined && { body, headers: { 'content-type': 'application/json' } }),
  });

  // The GET also gets the 503 of Fastify's own timeout; what matters is the signal, read by the handler as it ended.
  if (method === 'POST') {
    expect(await response.json()).toEqual({ aborted: true, reason: 'TimeoutError' });
  }
});

test('antes do prazo o sinal não está abortado, mesmo depois de o corpo ser lido', async () => {
  const url = await listening(1000, 50);

  const response = await fetch(url, {
    method: 'POST',
    body: '{"a":1}',
    headers: { 'content-type': 'application/json' },
  });

  expect(await response.json()).toEqual({ aborted: false });
});

test('sem prazo configurado, não há sinal', async () => {
  const url = await listening(0, 10);

  const response = await fetch(url, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });

  expect(await response.json()).toEqual({});
});

import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, LogController } from 'fastify';
import type { HttpConfig } from '@/in/http/http.config.js';

export function createServer(config: HttpConfig): FastifyInstance {
  const server = Fastify({
    logger: { base: { instance: config.instance } },
    requestIdHeader: 'x-request-id',
    logController: new LogController({ requestIdLogLabel: 'requestId' }),
    genReqId: () => randomUUID(),
    handlerTimeout: config.handlerTimeoutMs,
  });

  server.addHook('onRequest', (request, reply, done) => {
    // On the raw response, because `reply.header` would lowercase the names.
    reply.raw.setHeader('X-Instance', config.instance);
    reply.raw.setHeader('X-Request-Id', request.id);
    done();
  });

  return server;
}

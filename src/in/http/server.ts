import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, LogController } from 'fastify';
import type { HttpConfig } from '@/in/http/http.config.js';

/** `describeError` reduces every logged error to what may be in a log. */
export function createServer(
  config: HttpConfig,
  describeError: (error: unknown) => { type: string; message: string; stack: string },
): FastifyInstance {
  const server = Fastify({
    logger: { serializers: { err: describeError } },
    requestIdHeader: 'x-request-id',
    logController: new LogController({ requestIdLogLabel: 'requestId' }),
    genReqId: () => randomUUID(),
    handlerTimeout: config.handlerTimeoutMs,
  });

  server.addHook('onRequest', (request, reply, done) => {
    // On the raw response, because `reply.header` would lowercase the name.
    reply.raw.setHeader('X-Request-Id', request.id);
    done();
  });

  return server;
}

import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest, LogController } from 'fastify';
import type { HttpConfig } from '@/in/http/http.config.js';
import { sendNotFoundPage } from '@/in/http/pages/error-page.js';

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
    // An address that Fastify refuses before the routes, malformed or with a parameter too long. No hook runs.
    frameworkErrors: (error, request, reply) => {
      returnRequestId(request, reply);
      sendNotFoundPage(reply, error.code === 'FST_ERR_BAD_URL' ? 400 : 404);
    },
  });

  server.addHook('onRequest', (request, reply, done) => {
    returnRequestId(request, reply);
    done();
  });

  return server;
}

function returnRequestId(request: FastifyRequest, reply: FastifyReply): void {
  // On the raw response, because `reply.header` would lowercase the name.
  reply.raw.setHeader('X-Request-Id', request.id);
}

import { randomUUID } from 'node:crypto';
import { maxHeaderSize } from 'node:http';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest, LogController } from 'fastify';
import type { HttpConfig } from '@/in/http/http.config.js';
import { sendNotFoundPage } from '@/in/http/pages/error-page.js';
import { isPartnerApiAddress } from '@/in/http/partner-api/api-key.js';
import { sendPartnerApiMalformedAddress } from '@/in/http/partner-api/partner-api.routes.js';
import type { PartnerApiConfig } from '@/in/http/partner-api/partner-api.config.js';

/** `describeError` reduces every logged error to what may be in a log. */
export function createServer(
  config: HttpConfig,
  describeError: (error: unknown) => { type: string; message: string; stack: string },
  partnerApi: PartnerApiConfig,
): FastifyInstance {
  const server = Fastify({
    logger: { serializers: { err: describeError } },
    requestIdHeader: 'x-request-id',
    logController: new LogController({ requestIdLogLabel: 'requestId' }),
    genReqId: () => randomUUID(),
    handlerTimeout: config.handlerTimeoutMs,
    // Node refuses a longer address, so that no parameter is too long for the hooks of an area to decide first.
    routerOptions: { maxParamLength: maxHeaderSize },
    // A malformed address, which Fastify refuses before the routes. No hook runs, so the API is answered here, with the
    // same key and the same codes as for any other address of it that has no route (M30).
    frameworkErrors: (_error, request, reply) => {
      returnRequestId(request, reply);
      if (isPartnerApiAddress(request.url)) {
        sendPartnerApiMalformedAddress(request, reply, partnerApi);
        return;
      }
      sendNotFoundPage(reply, 400);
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

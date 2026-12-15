import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { hasPartnerKey } from '@/in/http/partner-api/api-key.js';
import type { GetTicketHandler } from '@/in/http/partner-api/get-ticket.handler.js';
import type { ListEventsHandler } from '@/in/http/partner-api/list-events.handler.js';
import { translateApiError } from '@/in/http/partner-api/api-errors.js';
import type { PartnerApiConfig } from '@/in/http/partner-api/partner-api.config.js';
import type { PurchaseTicketHandler } from '@/in/http/partner-api/purchase-ticket.handler.js';

/** The answer for an address that is none of the three routes. */
const notFound = { error: 'not_found' } as const;

/** A malformed address under `/api`, which Fastify refuses before any hook: the same key and codes as the scope. */
export function sendPartnerApiMalformedAddress(
  request: FastifyRequest,
  reply: FastifyReply,
  config: PartnerApiConfig,
): void {
  if (hasPartnerKey(request.headers, config.apiKey)) {
    void reply.code(404).send(notFound);
  } else {
    void reply.code(401).send({ error: 'unauthorized' });
  }
}

/** What the handlers of the API receive from main.ts. */
export type PartnerApiHandlers = Readonly<{
  listEvents: ListEventsHandler;
  purchaseTicket: PurchaseTicketHandler;
  getTicket: GetTicketHandler;
}>;

/**
 * The scope of the API: encapsulated, so that its hooks and its error handler do not reach the pages. The key and the 404
 * in JSON are for all of `/api` (A21 of the spec of F04); the three routes are under `/api/partner`.
 */
export function registerPartnerApi(
  server: FastifyInstance,
  config: PartnerApiConfig,
  handlers: PartnerApiHandlers,
): void {
  void server.register(
    (api, _options, done) => {
      // The first hook, before the body is read: without the key, a broken body is still a 401 (A2 of the spec of F04).
      api.addHook('onRequest', async (request, reply) => {
        if (!hasPartnerKey(request.headers, config.apiKey)) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
        return undefined;
      });

      // An address that is none of the three routes: the only code outside the contract of the draft (A21).
      api.setNotFoundHandler((_request, reply) => reply.code(404).send(notFound));

      // The contract has a code for each refusal; any other failure is a 500, with the message left in the log only.
      api.setErrorHandler((error, request, reply) => {
        // Fastify reads the body before the 404 handler, so a bad body at an address with no route lands here (A21).
        if (request.is404) {
          return reply.code(404).send(notFound);
        }
        const { status, code } = translateApiError(error);
        if (status === 500) {
          request.log.error({ err: error }, 'partner api failed');
        }
        return reply.code(status).send({ error: code });
      });

      void api.register(
        (partner, _partnerOptions, partnerDone) => {
          partner.get('/events', handlers.listEvents.handle);
          partner.post('/events/:eventId/purchases', handlers.purchaseTicket.handle);
          // An empty id is no ticket and no id: the address has no route (C28), though the router matches it.
          partner.get<{ Params: { ticketId: string } }>('/tickets/:ticketId', (request, reply) =>
            request.params.ticketId === '' ? reply.callNotFound() : handlers.getTicket.handle(request),
          );
          partnerDone();
        },
        { prefix: '/partner' },
      );
      done();
    },
    { prefix: '/api' },
  );
}

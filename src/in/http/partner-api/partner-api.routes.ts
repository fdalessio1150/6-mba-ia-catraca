import type { FastifyInstance } from 'fastify';
import { isPartnerKey } from '@/in/http/partner-api/api-key.js';
import type { ListEventsHandler } from '@/in/http/partner-api/list-events.handler.js';
import type { PartnerApiConfig } from '@/in/http/partner-api/partner-api.config.js';

/** What the handlers of the API receive from main.ts. */
export type PartnerApiHandlers = Readonly<{
  listEvents: ListEventsHandler;
}>;

/** The scope of the API: encapsulated, so that its hooks and its error handler do not reach the pages. */
export function registerPartnerApi(
  server: FastifyInstance,
  config: PartnerApiConfig,
  handlers: PartnerApiHandlers,
): void {
  void server.register(
    (api, _options, done) => {
      // The first hook, before the body is read: without the key, a broken body is still a 401 (A2 of the spec of F04).
      api.addHook('onRequest', async (request, reply) => {
        const key = request.headers['x-api-key'];
        if (!isPartnerKey(typeof key === 'string' ? key : undefined, config.apiKey)) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
        return undefined;
      });

      // The contract has a code for each refusal; any other failure is a 500, with the message left in the log only.
      api.setErrorHandler((error, request, reply) => {
        request.log.error({ err: error }, 'partner api failed');
        return reply.code(500).send({ error: 'internal_error' });
      });

      api.get('/events', handlers.listEvents.handle);
      done();
    },
    { prefix: '/api/partner' },
  );
}

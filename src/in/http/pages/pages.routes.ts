import { fileURLToPath } from 'node:url';
import fastifyView from '@fastify/view';
import ejs from 'ejs';
import type { FastifyInstance, RouteOptions } from 'fastify';
import { errorStatus, sendFailurePage, sendNotFoundPage } from '@/in/http/pages/error-page.js';
import type { Viewer } from '@/in/http/pages/viewer.js';

declare module 'fastify' {
  interface FastifyReply {
    /** What every view receives. Missing while the hooks of the pages have not run. */
    locals?: { viewer?: Viewer };
  }
}

type PageRoute = Readonly<Pick<RouteOptions, 'method' | 'url' | 'handler'>>;

/** The routes of each area, received from main.ts. */
export type PageRoutes = Readonly<{ public: readonly PageRoute[] }>;

/** The scope of the pages: what is registered here does not reach `/health` nor the partner API. */
export function registerPages(server: FastifyInstance, routes: PageRoutes): void {
  void server.register(async (pages) => {
    await pages.register(fastifyView, {
      engine: { ejs },
      root: fileURLToPath(new URL('../views', import.meta.url)),
      layout: 'layout.ejs',
    });

    // Only forms reach the pages: without this, JSON would be read, and refused, even before a 404.
    pages.removeAllContentTypeParsers();

    pages.addHook('onRequest', (_request, reply, done) => {
      void reply.header('Cache-Control', 'no-store');
      reply.locals = { viewer: { kind: 'visitor' } };
      done();
    });

    // Also answers every address that no other scope handles.
    pages.setNotFoundHandler((_request, reply) => sendNotFoundPage(reply));
    pages.setErrorHandler((error, request, reply) => {
      const status = errorStatus(error);
      if (status >= 500) {
        request.log.error({ err: error }, 'page failed');
      } else {
        request.log.info({ err: error }, 'page request refused');
      }
      sendFailurePage(reply, status);
    });

    for (const route of routes.public) {
      pages.route(route);
    }
  });
}

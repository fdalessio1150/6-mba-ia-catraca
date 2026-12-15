import type { FastifyInstance } from 'fastify';
import { sendForeignOriginPage } from '@/in/http/pages/error-page.js';

/**
 * `SameSite=Lax` lets the cookie go with a form from another port or subdomain, which the browser
 * takes as the same site. Without the header (curl, an old browser) the form passes: a current
 * browser always sends it with a POST.
 */
export function isForeignOrigin(origin: string | undefined, host: string): boolean {
  if (origin === undefined) {
    return false;
  }
  const url = URL.parse(origin);
  return url === null || url.host === '' || url.host !== host.toLowerCase();
}

/** Before the session and the role, so that a visitor gets the refusal too, and not the way to log in. */
export function refuseForeignForms(pages: FastifyInstance): void {
  pages.addHook('onRequest', async (request, reply) => {
    const { origin } = request.headers;
    if (request.method === 'POST' && isForeignOrigin(origin, request.host)) {
      request.log.info({ origin }, 'form from another origin refused');
      return sendForeignOriginPage(reply);
    }
  });
}

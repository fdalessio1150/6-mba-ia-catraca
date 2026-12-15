import type { FastifyInstance } from 'fastify';
import { sendForeignOriginPage } from '@/in/http/pages/error-page.js';

/**
 * `SameSite=Lax` lets the cookie go with a form from another port or subdomain, which the browser
 * takes as the same site. Without the header, it is up to the other signals (`isForeignSubmission`).
 */
export function isForeignOrigin(origin: string | undefined, host: string): boolean {
  if (origin === undefined) {
    return false;
  }
  const url = URL.parse(origin);
  return url === null || url.host === '' || url.host !== host.toLowerCase();
}

export type SubmissionHeaders = Readonly<{
  origin?: string | undefined;
  referer?: string | undefined;
  secFetchSite?: string | undefined;
}>;

/** A subdomain or another port is `same-site` for the browser, and foreign here. */
const foreignFetchSites: ReadonlySet<string> = new Set(['cross-site', 'same-site']);

/**
 * Any of the three signals of the browser refuses the form: a browser may leave out the `Origin`, and then the other two
 * still tell. A `Referer` that is not an address says nothing. Without any of them (curl), the form passes.
 */
export function isForeignSubmission({ origin, referer, secFetchSite }: SubmissionHeaders, host: string): boolean {
  return (
    isForeignOrigin(origin, host) ||
    (secFetchSite !== undefined && foreignFetchSites.has(secFetchSite)) ||
    isForeignReferer(referer, host)
  );
}

function isForeignReferer(referer: string | undefined, host: string): boolean {
  const url = referer === undefined ? null : URL.parse(referer);
  return url !== null && url.host !== host.toLowerCase();
}

/** Before the session and the role, so that a visitor gets the refusal too, and not the way to log in. */
export function refuseForeignForms(pages: FastifyInstance): void {
  pages.addHook('onRequest', async (request, reply) => {
    if (request.method !== 'POST') {
      return;
    }
    const { origin, referer } = request.headers;
    const secFetchSite = request.headers['sec-fetch-site'];
    const signals = { origin, referer, secFetchSite: typeof secFetchSite === 'string' ? secFetchSite : undefined };
    if (isForeignSubmission(signals, request.host)) {
      request.log.info(signals, 'form from another origin refused');
      return sendForeignOriginPage(reply);
    }
  });
}

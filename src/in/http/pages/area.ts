import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Role } from '@/app/accounts/account.js';
import type { SessionUser } from '@/app/accounts/session.js';
import { nextQuery } from '@/in/http/pages/destination.js';
import { sendWrongRolePage } from '@/in/http/pages/error-page.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set only inside an area. Read it with `requireUser`. */
    areaUser?: SessionUser;
  }
}

/**
 * Lets only who has the role reach the scope, and before the body is read. Covers also the addresses
 * that do not exist in it, if it has its own "not found".
 */
export function restrictToRole(area: FastifyInstance, role: Role): void {
  area.addHook('onRequest', async (request, reply) => {
    const viewer = reply.locals?.viewer;
    if (viewer?.kind !== 'user') {
      return redirectToLogIn(request, reply);
    }
    if (viewer.role !== role) {
      return sendWrongRolePage(reply, role);
    }
    request.areaUser = { id: viewer.id, role: viewer.role, name: viewer.name };
  });
}

/** A form cannot be sent again by opening its address, so who sends one comes back to the page of the form. */
function redirectToLogIn(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const next = request.method === 'POST' ? refererPath(request) : request.url;
  return reply.redirect(`/login${nextQuery(next)}`, 303);
}

/** Empty without the header, or if the form is in another site. */
function refererPath(request: FastifyRequest): string {
  const url = URL.parse(request.headers.referer ?? '');
  return url?.host === request.host ? url.pathname + url.search : '';
}

/** Who is logged in. Throws outside an area, where nothing guarantees that someone is. */
export function requireUser(request: FastifyRequest): SessionUser {
  if (!request.areaUser) {
    throw new Error(`${request.method} ${request.routeOptions.url ?? 'unknown route'} is outside an area`);
  }
  return request.areaUser;
}

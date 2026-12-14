import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Role } from '@/app/accounts/account.js';

const defaultDestinations: Readonly<Record<Role, string>> = {
  organizer: '/organizer/events',
  participant: '/',
};

/** Only to resolve an address: what leaves it leads to another site. */
const fictitiousOrigin = 'http://catraca.invalid';

const withNext = z.object({ next: z.string() });

/** Where a log in or a sign up leads without `next`. */
export function defaultDestination(role: Role): string {
  return defaultDestinations[role];
}

/**
 * The `next` of a query or of a form: the address to go to after the log in, already resolved and
 * encoded. Empty if it is missing or is not of the product.
 */
export function readNext(source: unknown): string {
  const next = withNext.safeParse(source).data?.next ?? '';
  const url = next === '' ? null : URL.parse(next, fictitiousOrigin);
  // "/.//site.com" keeps the origin, but resolves to "//site.com", which the browser takes to another site.
  if (url?.origin !== fictitiousOrigin || !/^\/(?!\/)/.test(url.pathname)) {
    return '';
  }
  return url.pathname + url.search + url.hash;
}

/** Goes after the address of the log in or of the sign up. */
export function nextQuery(next: string): string {
  return next === '' ? '' : `?next=${encodeURIComponent(next)}`;
}

/** Where a log in or a sign up leads. `source` is the form or the query with the `next`. */
export function destination(role: Role, source: unknown): string {
  return readNext(source) || defaultDestination(role);
}

/** The log in and the sign up are not for who is already logged in. Undefined for a visitor. */
export function redirectLoggedIn(request: FastifyRequest, reply: FastifyReply): FastifyReply | undefined {
  const viewer = reply.locals?.viewer;
  return viewer?.kind === 'user' ? reply.redirect(destination(viewer.role, request.query), 303) : undefined;
}

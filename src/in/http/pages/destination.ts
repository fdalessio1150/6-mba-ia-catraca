import type { FastifyReply } from 'fastify';
import type { Role } from '@/app/accounts/account.js';

const defaultDestinations: Readonly<Record<Role, string>> = {
  organizer: '/organizer/events',
  participant: '/',
};

/** Where a log in or a sign up leads. */
export function defaultDestination(role: Role): string {
  return defaultDestinations[role];
}

/** The log in and the sign up are not for who is already logged in. Undefined for a visitor. */
export function redirectLoggedIn(reply: FastifyReply): FastifyReply | undefined {
  const viewer = reply.locals?.viewer;
  return viewer?.kind === 'user' ? reply.redirect(defaultDestination(viewer.role), 303) : undefined;
}

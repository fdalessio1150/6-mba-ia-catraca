import type { FastifyReply, FastifyRequest } from 'fastify';

const cookieName = 'catraca_session';

/** Empty without the cookie. */
export function readSessionToken(request: FastifyRequest): string {
  return request.cookies[cookieName] ?? '';
}

export function clearSessionCookie(reply: FastifyReply): void {
  void reply.clearCookie(cookieName, { path: '/' });
}

/** Without `Secure`, because the product runs on http://localhost. */
export function sendSessionCookie(reply: FastifyReply, session: Readonly<{ token: string; expiresAt: Date }>): void {
  void reply.setCookie(cookieName, session.token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: session.expiresAt,
  });
}

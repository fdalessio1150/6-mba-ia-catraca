import type { FastifyReply, FastifyRequest } from 'fastify';
import type { LogOutUseCase } from '@/app/accounts/log-out.usecase.js';
import { clearSessionCookie, readSessionToken } from '@/in/http/pages/session-cookie.js';

export class LogOutHandler {
  constructor(private readonly logOut: LogOutUseCase) {}

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const token = readSessionToken(request);
    // A form of another site arrives without the cookie (SameSite=Lax): clearing it would log the person out.
    if (token !== '') {
      await this.logOut.execute({ token });
      clearSessionCookie(reply);
    }
    return reply.redirect('/', 303);
  };
}

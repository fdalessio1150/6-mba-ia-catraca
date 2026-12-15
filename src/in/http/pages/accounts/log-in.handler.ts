import type { FastifyReply, FastifyRequest } from 'fastify';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import type { LogInUseCase } from '@/app/accounts/log-in.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { invalidCredentials, logInView, readLogInForm } from '@/in/http/pages/accounts/log-in.model.js';
import { destination, readNext, redirectLoggedIn } from '@/in/http/pages/destination.js';
import { readSessionToken, sendSessionCookie } from '@/in/http/pages/session-cookie.js';

export class LogInHandler {
  constructor(private readonly logIn: LogInUseCase) {}

  readonly show = (request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    redirectLoggedIn(request, reply) ?? reply.view('log-in.ejs', logInView({ next: readNext(request.query) }));

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const fields = readLogInForm(request.body);
    if (fields === undefined) {
      return refuse(request, reply);
    }
    try {
      const session = await this.logIn.execute({
        ...fields,
        previousToken: readSessionToken(request),
        signal: requestDeadline(request),
      });
      sendSessionCookie(reply, session);
      return reply.redirect(destination(session.role, request.body), 303);
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        return refuse(request, reply);
      }
      throw error;
    }
  };
}

function refuse(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  return reply.code(422).view('log-in.ejs', logInView(request.body, invalidCredentials));
}

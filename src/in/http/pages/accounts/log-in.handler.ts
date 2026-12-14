import type { FastifyReply, FastifyRequest } from 'fastify';
import { InvalidCredentialsError } from '@/app/accounts/errors.js';
import type { LogInUseCase } from '@/app/accounts/log-in.usecase.js';
import { invalidCredentials, logInView, readLogInForm } from '@/in/http/pages/accounts/log-in.model.js';
import { defaultDestination } from '@/in/http/pages/destination.js';
import { sendSessionCookie } from '@/in/http/pages/session-cookie.js';

export class LogInHandler {
  constructor(private readonly logIn: LogInUseCase) {}

  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply => reply.view('log-in.ejs', logInView());

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const input = readLogInForm(request.body);
    if (input === undefined) {
      return refuse(request, reply);
    }
    try {
      const session = await this.logIn.execute(input);
      sendSessionCookie(reply, session);
      return reply.redirect(defaultDestination(session.role), 303);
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

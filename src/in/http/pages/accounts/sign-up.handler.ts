import type { FastifyReply, FastifyRequest } from 'fastify';
import { EmailTakenError } from '@/app/accounts/errors.js';
import type { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { emailTaken, readSignUpForm, signUpView } from '@/in/http/pages/accounts/sign-up.model.js';
import { defaultDestination, redirectLoggedIn } from '@/in/http/pages/destination.js';
import { readSessionToken, sendSessionCookie } from '@/in/http/pages/session-cookie.js';

export class SignUpHandler {
  constructor(private readonly signUp: SignUpUseCase) {}

  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    redirectLoggedIn(reply) ?? reply.view('sign-up.ejs', signUpView());

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const form = readSignUpForm(request.body);
    if (form.fields === undefined) {
      return reply.code(422).view('sign-up.ejs', signUpView(request.body, form.errors));
    }
    try {
      const session = await this.signUp.execute({ ...form.fields, previousToken: readSessionToken(request) });
      sendSessionCookie(reply, session);
      return reply.redirect(defaultDestination('participant'), 303);
    } catch (error) {
      if (error instanceof EmailTakenError) {
        return reply.code(422).view('sign-up.ejs', signUpView(request.body, emailTaken));
      }
      throw error;
    }
  };
}

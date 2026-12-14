import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SignUpUseCase } from '@/app/accounts/sign-up.usecase.js';
import { signUpForm } from '@/in/http/pages/accounts/sign-up.model.js';
import { sendSessionCookie } from '@/in/http/pages/session-cookie.js';

export class SignUpHandler {
  constructor(private readonly signUp: SignUpUseCase) {}

  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.view('sign-up.ejs', { title: 'Criar conta' });

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const session = await this.signUp.execute(signUpForm.parse(request.body));
    sendSessionCookie(reply, session);
    return reply.redirect('/', 303);
  };
}

import type { FastifyReply, FastifyRequest } from 'fastify';

/** Provisional page, replaced by the showcase of F05. */
export class HomeHandler {
  readonly handle = (_request: FastifyRequest, reply: FastifyReply): FastifyReply => reply.view('home.ejs');
}

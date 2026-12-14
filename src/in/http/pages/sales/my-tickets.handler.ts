import type { FastifyReply, FastifyRequest } from 'fastify';

export class MyTicketsHandler {
  /** Provisional page, with its content in F05. */
  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.view('my-tickets.ejs', { title: 'Meus ingressos' });
}

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ListMyTicketsUseCase } from '@/app/sales/list-my-tickets.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { myTicketsView, readHighlightedTicket } from '@/in/http/pages/sales/my-tickets.model.js';

/** "Meus ingressos", in `/my-tickets`, only for the participant: the tickets of the account (A12 of the spec of F05). */
export class MyTicketsHandler {
  constructor(private readonly listMyTickets: ListMyTicketsUseCase) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const output = await this.listMyTickets.execute({ accountId: requireUser(request).id });
    return reply.view('my-tickets.ejs', myTicketsView(output, readHighlightedTicket(request.query)));
  };
}

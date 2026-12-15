import type { FastifyRequest } from 'fastify';
import type { GetTicketUseCase } from '@/app/sales/get-ticket.usecase.js';
import { type TicketResponse, ticketResponse } from '@/in/http/partner-api/get-ticket.model.js';

export class GetTicketHandler {
  constructor(private readonly getTicket: GetTicketUseCase) {}

  readonly handle = async (request: FastifyRequest<{ Params: { ticketId: string } }>): Promise<TicketResponse> =>
    ticketResponse(await this.getTicket.execute({ ticketId: request.params.ticketId }));
}

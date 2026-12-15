import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PurchaseTicketUseCase } from '@/app/sales/purchase-ticket.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { type PurchaseResponse, purchaseRequest, purchaseResponse } from '@/in/http/partner-api/purchase-ticket.model.js';

export class PurchaseTicketHandler {
  constructor(private readonly purchaseTicket: PurchaseTicketUseCase) {}

  readonly handle = async (
    request: FastifyRequest<{ Params: { eventId: string } }>,
    reply: FastifyReply,
  ): Promise<PurchaseResponse> => {
    // Before the event is looked at: the order of the contract is 422, 404, 409.
    const { buyerEmail, cardNumber } = purchaseRequest.parse(request.body);
    const { eventId } = request.params;
    const output = await this.purchaseTicket.execute({
      eventId,
      cardNumber,
      buyer: { email: buyerEmail },
      signal: requestDeadline(request),
    });
    // Nothing of the buyer or the card: the ids are enough to follow a purchase (A13 of the spec of F04).
    request.log.info({ ticketId: output.ticketId, eventId }, 'ticket purchased');
    void reply.code(202);
    return purchaseResponse(output);
  };
}

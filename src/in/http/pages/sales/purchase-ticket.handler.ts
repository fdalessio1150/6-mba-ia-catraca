import type { FastifyReply, FastifyRequest } from 'fastify';
import { EventNotAvailableError, SoldOutError } from '@/app/sales/errors.js';
import type { GetEventOnSaleOutput } from '@/app/sales/get-event-on-sale.dto.js';
import type { GetEventOnSaleUseCase } from '@/app/sales/get-event-on-sale.usecase.js';
import type { PurchaseTicketUseCase } from '@/app/sales/purchase-ticket.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPageView, notOnSalePageView, readEventOnSaleId } from '@/in/http/pages/sales/event-on-sale.model.js';
import {
  invalidCardMessage,
  noLongerOnSaleMessage,
  purchasedTicketPath,
  readCardNumber,
} from '@/in/http/pages/sales/purchase-ticket.model.js';

/** The purchase through the page of the event, in `POST /events/{id}/purchases`, only for the participant. */
export class PurchaseTicketPageHandler {
  constructor(
    private readonly getEventOnSale: GetEventOnSaleUseCase,
    private readonly purchaseTicket: PurchaseTicketUseCase,
  ) {}

  /** The refusals in the order of A6 of the spec of F05: the area (by its hook), the card, the event. */
  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const accountId = requireUser(request).id;
    const eventId = readEventOnSaleId(request.params);
    const cardNumber = readCardNumber(request.body);
    if (cardNumber === undefined) {
      return this.refuse(reply, eventId, { cardError: invalidCardMessage });
    }
    let ticketId: string;
    try {
      ({ ticketId } = await this.purchaseTicket.execute({
        eventId,
        cardNumber,
        buyer: { accountId },
        signal: requestDeadline(request),
      }));
    } catch (error) {
      if (error instanceof EventNotAvailableError) {
        return sendNoLongerOnSale(reply);
      }
      if (error instanceof SoldOutError) {
        return this.refuse(reply, eventId, { soldOut: true });
      }
      throw error;
    }
    // The same message as the API, and nothing of the card (A11 of the spec of F05).
    request.log.info({ ticketId, eventId }, 'ticket purchased');
    return reply.redirect(purchasedTicketPath(ticketId), 303);
  };

  /**
   * 422 with the page of the event, which shows the message of the field or the sold out. An event sold out shows only
   * that, whatever the card, because a right card would not make the purchase pass (A6 of the spec of F05).
   */
  private async refuse(
    reply: FastifyReply,
    eventId: string,
    refusal: Parameters<typeof eventPageView>[2],
  ): Promise<FastifyReply> {
    let eventOnSale: GetEventOnSaleOutput;
    try {
      eventOnSale = await this.getEventOnSale.execute({ eventId });
    } catch (error) {
      if (error instanceof EventNotAvailableError) {
        return sendNoLongerOnSale(reply);
      }
      throw error;
    }
    return reply.code(422).view('event.ejs', eventPageView(eventOnSale, reply.locals?.viewer, refusal));
  }
}

/** 404 with nothing of the event, as the page of an event that is not on sale (A5 of the spec of F05). */
function sendNoLongerOnSale(reply: FastifyReply): FastifyReply {
  return reply.code(404).view('error.ejs', notOnSalePageView(noLongerOnSaleMessage));
}

import type { FastifyReply, FastifyRequest } from 'fastify';
import { EventNotAvailableError } from '@/app/sales/errors.js';
import type { GetEventOnSaleUseCase } from '@/app/sales/get-event-on-sale.usecase.js';
import type { GetEventOnSaleOutput } from '@/app/sales/get-event-on-sale.dto.js';
import { nextQuery } from '@/in/http/pages/destination.js';
import {
  eventOnSaleView,
  notOnSaleMessage,
  purchaseArea,
  readEventOnSaleId,
} from '@/in/http/pages/sales/event-on-sale.model.js';

/** The public page of an event on sale, in `/events/{id}`, with the purchase for the participant. */
export class ShowEventHandler {
  constructor(private readonly getEventOnSale: GetEventOnSaleUseCase) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    let eventOnSale: GetEventOnSaleOutput;
    try {
      eventOnSale = await this.getEventOnSale.execute({ eventId: readEventOnSaleId(request.params) });
    } catch (error) {
      if (error instanceof EventNotAvailableError) {
        // Nothing of the event, so that no one learns whether it exists (R13).
        return reply.code(404).view('error.ejs', { title: notOnSaleMessage.replace(/\.$/, ''), message: notOnSaleMessage });
      }
      throw error;
    }
    const event = eventOnSaleView(eventOnSale);
    return reply.view('event.ejs', {
      title: event.name,
      event,
      purchase: purchaseArea(event.soldOut, reply.locals?.viewer),
      // The visitor who logs in or signs up comes back to the event (PRD A18).
      nextQuery: nextQuery(event.path),
    });
  };
}

import type { FastifyReply, FastifyRequest } from 'fastify';
import { EventNotAvailableError } from '@/app/sales/errors.js';
import type { GetEventOnSaleUseCase } from '@/app/sales/get-event-on-sale.usecase.js';
import type { GetEventOnSaleOutput } from '@/app/sales/get-event-on-sale.dto.js';
import {
  eventPageView,
  notOnSaleMessage,
  notOnSalePageView,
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
        return reply.code(404).view('error.ejs', notOnSalePageView(notOnSaleMessage));
      }
      throw error;
    }
    return reply.view('event.ejs', eventPageView(eventOnSale, reply.locals?.viewer));
  };
}

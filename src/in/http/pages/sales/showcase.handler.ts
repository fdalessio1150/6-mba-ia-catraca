import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ListEventsOnSaleUseCase } from '@/app/sales/list-events-on-sale.usecase.js';
import { eventOnSaleView } from '@/in/http/pages/sales/event-on-sale.model.js';

/** The showcase, in `/`: the events on sale, in the order of the rule (A2 of the spec of F05). */
export class ShowcaseHandler {
  constructor(private readonly listEventsOnSale: ListEventsOnSaleUseCase) {}

  readonly show = async (_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const { events } = await this.listEventsOnSale.execute();
    return reply.view('showcase.ejs', { events: events.map(eventOnSaleView) });
  };
}

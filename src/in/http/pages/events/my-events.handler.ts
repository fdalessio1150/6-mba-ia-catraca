import type { FastifyReply, FastifyRequest } from 'fastify';
import type { ListEventsUseCase } from '@/app/events/list-events.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { defaultDestination } from '@/in/http/pages/destination.js';
import { eventView, readListNotice } from '@/in/http/pages/events/event.model.js';

export class MyEventsHandler {
  constructor(private readonly listEvents: ListEventsUseCase) {}

  /** The address of the area has no page of its own. */
  readonly redirect = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.redirect(defaultDestination('organizer'), 303);

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const { events } = await this.listEvents.execute({ organizerId: requireUser(request).id });
    return reply.view('my-events.ejs', {
      title: 'Meus eventos',
      events: events.map(eventView),
      notice: readListNotice(request.query),
    });
  };
}

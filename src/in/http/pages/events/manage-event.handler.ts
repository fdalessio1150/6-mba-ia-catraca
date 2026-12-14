import type { FastifyReply, FastifyRequest } from 'fastify';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventView, readEventId, readNotice } from '@/in/http/pages/events/event.model.js';

export class ManageEventHandler {
  constructor(private readonly getEvent: GetEventUseCase) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const { event } = await this.getEvent.execute({
      id: readEventId(request.params),
      organizerId: requireUser(request).id,
    });
    return reply.view('manage-event.ejs', {
      title: event.name,
      event: eventView(event),
      notice: readNotice(request.query),
    });
  };
}

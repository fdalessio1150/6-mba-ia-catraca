import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventView, readNotice } from '@/in/http/pages/events/event.model.js';

const params = z.object({ id: z.string() });

export class ManageEventHandler {
  constructor(private readonly getEvent: GetEventUseCase) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const { id } = params.parse(request.params);
    const { event } = await this.getEvent.execute({ id, organizerId: requireUser(request).id });
    return reply.view('manage-event.ejs', {
      title: event.name,
      event: eventView(event),
      notice: readNotice(request.query),
    });
  };
}

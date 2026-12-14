import type { FastifyReply, FastifyRequest } from 'fastify';
import type { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath } from '@/in/http/pages/events/event.model.js';
import { readEventForm } from '@/in/http/pages/events/event-form.model.js';

export class CreateEventHandler {
  constructor(private readonly createEvent: CreateEventUseCase) {}

  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.view('new-event.ejs', { title: 'Criar evento' });

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const organizerId = requireUser(request).id;
    const { id } = await this.createEvent.execute({ organizerId, ...readEventForm(request.body) });
    return reply.redirect(`${eventPath(id)}?notice=created`, 303);
  };
}

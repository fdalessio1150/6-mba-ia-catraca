import type { FastifyReply, FastifyRequest } from 'fastify';
import type { CreateEventUseCase } from '@/app/events/create-event.usecase.js';
import { StartInPastError } from '@/app/events/errors.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath } from '@/in/http/pages/events/event.model.js';
import { eventFormView, readEventForm, startInPast } from '@/in/http/pages/events/event-form.model.js';

const title = 'Criar evento';

export class CreateEventHandler {
  constructor(private readonly createEvent: CreateEventUseCase) {}

  readonly show = (_request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.view('new-event.ejs', { title, ...eventFormView() });

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const organizerId = requireUser(request).id;
    const form = readEventForm(request.body, new Date());
    if (form.fields === undefined) {
      return reply.code(422).view('new-event.ejs', { title, ...eventFormView(request.body, form.errors) });
    }
    try {
      const { id } = await this.createEvent.execute({ organizerId, ...form.fields });
      return reply.redirect(`${eventPath(id)}?notice=created`, 303);
    } catch (error) {
      if (error instanceof StartInPastError) {
        return reply.code(422).view('new-event.ejs', { title, ...eventFormView(request.body, startInPast) });
      }
      throw error;
    }
  };
}

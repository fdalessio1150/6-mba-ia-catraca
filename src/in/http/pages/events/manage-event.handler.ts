import type { FastifyReply, FastifyRequest } from 'fastify';
import { StartInPastError } from '@/app/events/errors.js';
import type { Event } from '@/app/events/event.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import type { UpdateEventUseCase } from '@/app/events/update-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, eventView, readEventId, readNotice } from '@/in/http/pages/events/event.model.js';
import {
  eventFormView,
  readEventForm,
  savedEventFormView,
  startInPast,
} from '@/in/http/pages/events/event-form.model.js';

type FormView = ReturnType<typeof eventFormView>;

/** The page of one event: its saved data at the top, and the form that edits it. */
export class ManageEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly updateEvent: UpdateEventUseCase,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await this.#ownedEvent(request);
    return this.#page(reply, event, savedEventFormView(event), readNotice(request.query));
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    // Before the fields: the event of another organizer is not found, whatever was sent (R13).
    const event = await this.#ownedEvent(request);
    const form = readEventForm(request.body, new Date());
    if (form.fields === undefined) {
      return this.#page(reply.code(422), event, eventFormView(request.body, form.errors));
    }
    try {
      await this.updateEvent.execute({ id: event.id, organizerId: event.organizerId, ...form.fields });
    } catch (error) {
      if (error instanceof StartInPastError) {
        return this.#page(reply.code(422), event, eventFormView(request.body, startInPast));
      }
      throw error;
    }
    return reply.redirect(`${eventPath(event.id)}?notice=saved`, 303);
  };

  async #ownedEvent(request: FastifyRequest): Promise<Event> {
    const { event } = await this.getEvent.execute({
      id: readEventId(request.params),
      organizerId: requireUser(request).id,
    });
    return event;
  }

  /** The saved data do not change when the form comes back with errors. */
  #page(reply: FastifyReply, event: Event, form: FormView, notice = ''): FastifyReply {
    return reply.view('manage-event.ejs', { title: event.name, event: eventView(event), notice, ...form });
  }
}

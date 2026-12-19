import type { FastifyReply, FastifyRequest } from 'fastify';
import type { DeleteEventUseCase } from '@/app/events/delete-event.usecase.js';
import { EventCancelledError, PublishedEventDeletionError } from '@/app/events/errors.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import { savedEventFormView } from '@/in/http/pages/events/event-form.model.js';
import { type ManageEventPage, ownedEvent } from '@/in/http/pages/events/event-page.js';

const publishedDeletionRefused = 'Evento publicado não pode ser excluído.';

/** Only a draft is deleted, and only by the confirmation. */
export class DeleteEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly deleteEvent: DeleteEventUseCase,
    private readonly page: ManageEventPage,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    if (event.status !== 'draft') {
      return reply.redirect(eventPath(event.id), 303);
    }
    return reply.view('delete-event.ejs', { title: 'Excluir rascunho', event: eventView(event) });
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const input = { id: readEventId(request.params), organizerId: requireUser(request).id };
    try {
      await this.deleteEvent.execute({ ...input, signal: requestDeadline(request) });
    } catch (error) {
      if (error instanceof EventCancelledError) {
        const { event } = await this.getEvent.execute(input);
        return this.page.sendCancelledRefusal(reply, event);
      }
      if (error instanceof PublishedEventDeletionError) {
        const { event } = await this.getEvent.execute(input);
        return this.page.send(reply.code(422), event, savedEventFormView(event), {
          refusal: publishedDeletionRefused,
        });
      }
      throw error;
    }
    return reply.redirect('/organizer/events?notice=deleted', 303);
  };
}

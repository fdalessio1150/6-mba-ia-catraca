import type { FastifyReply, FastifyRequest } from 'fastify';
import { EventCancelledError, StartInPastError } from '@/app/events/errors.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { startsInFuture } from '@/app/events/event.js';
import type { PublishEventUseCase } from '@/app/events/publish-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import { savedEventFormView, startInPast } from '@/in/http/pages/events/event-form.model.js';
import { type ManageEventPage, ownedEvent } from '@/in/http/pages/events/event-page.js';

/** Only the confirmation publishes, and it receives no field. */
export class PublishEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly publishEvent: PublishEventUseCase,
    private readonly page: ManageEventPage,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    if (event.status !== 'draft') {
      return reply.redirect(eventPath(event.id), 303);
    }
    // As the confirmation would answer, instead of asking for one that is refused.
    if (!startsInFuture(event.startsAt, new Date())) {
      return this.page.send(reply.code(422), event, savedEventFormView(event, startInPast));
    }
    return reply.view('publish-event.ejs', { title: 'Publicar evento', event: eventView(event) });
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const input = { id: readEventId(request.params), organizerId: requireUser(request).id };
    try {
      await this.publishEvent.execute({ ...input, signal: requestDeadline(request) });
    } catch (error) {
      if (error instanceof EventCancelledError) {
        const { event } = await this.getEvent.execute(input);
        return this.page.sendCancelledRefusal(reply, event);
      }
      if (error instanceof StartInPastError) {
        const { event } = await this.getEvent.execute(input);
        return this.page.send(reply.code(422), event, savedEventFormView(event, startInPast));
      }
      throw error;
    }
    return reply.redirect(`${eventPath(input.id)}?notice=published`, 303);
  };
}

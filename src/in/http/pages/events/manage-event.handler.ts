import type { FastifyReply, FastifyRequest } from 'fastify';
import { StartInPastError } from '@/app/events/errors.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import type { UpdateEventUseCase } from '@/app/events/update-event.usecase.js';
import { eventPath, readNotice } from '@/in/http/pages/events/event.model.js';
import {
  eventFormView,
  readEventForm,
  savedEventFormView,
  startInPast,
  wantsToPublish,
  withSavedStartAndVenue,
} from '@/in/http/pages/events/event-form.model.js';
import { ownedEvent, sendManageEventPage } from '@/in/http/pages/events/event-page.js';

/** The page of one event, and the form that edits it. */
export class ManageEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly updateEvent: UpdateEventUseCase,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    return sendManageEventPage(reply, event, savedEventFormView(event), readNotice(request.query));
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    // Before the fields: the event of another organizer is not found, whatever was sent (R13).
    const event = await ownedEvent(this.getEvent, request);
    const body = withSavedStartAndVenue(request.body, event);
    const form = readEventForm(body, new Date());
    if (form.fields === undefined) {
      return sendManageEventPage(reply.code(422), event, eventFormView(body, form.errors));
    }
    try {
      await this.updateEvent.execute({ id: event.id, organizerId: event.organizerId, ...form.fields });
    } catch (error) {
      if (error instanceof StartInPastError) {
        return sendManageEventPage(reply.code(422), event, eventFormView(body, startInPast));
      }
      throw error;
    }
    const path = eventPath(event.id);
    return reply.redirect(wantsToPublish(request.body) ? `${path}/publication` : `${path}?notice=saved`, 303);
  };
}

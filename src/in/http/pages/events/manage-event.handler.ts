import type { FastifyReply, FastifyRequest } from 'fastify';
import { EventStartedError, StartAndVenueLockedError, StartInPastError } from '@/app/events/errors.js';
import { closedForEditing } from '@/app/events/event.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { CapacityBelowOccupiedError } from '@/app/sales/errors.js';
import type { UpdateEventUseCase } from '@/app/sales/update-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { eventPath, readNotice } from '@/in/http/pages/events/event.model.js';
import {
  capacityBelowOccupied,
  eventFormView,
  readEditForm,
  savedEventFormView,
  startAndVenueLocked,
  startInPast,
  wantsToPublish,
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
    return sendManageEventPage(reply, event, savedEventFormView(event), { notice: readNotice(request.query, 'event') });
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    // Before the fields: the event of another organizer is not found, whatever was sent (R13).
    const event = await ownedEvent(this.getEvent, request);
    const now = new Date();
    // The page shows the refusal of a started event in place of the form, and no message of a field.
    if (closedForEditing(event, now)) {
      return sendManageEventPage(reply.code(422), event, eventFormView(request.body));
    }
    const form = readEditForm(request.body, event, now);
    if (form.fields === undefined) {
      return sendManageEventPage(reply.code(422), event, eventFormView(request.body, form.errors));
    }
    const input = { id: event.id, organizerId: event.organizerId };
    try {
      await this.updateEvent.execute({
        ...input,
        ...form.fields,
        signal: requestDeadline(request),
      });
    } catch (error) {
      if (
        error instanceof StartInPastError ||
        error instanceof EventStartedError ||
        error instanceof StartAndVenueLockedError ||
        error instanceof CapacityBelowOccupiedError
      ) {
        // The event may have been published since it was read: the page shows it as it is now.
        const { event: current } = await this.getEvent.execute(input);
        const errors = refusedFields(error);
        return sendManageEventPage(reply.code(422), current, eventFormView(request.body, errors));
      }
      throw error;
    }
    const path = eventPath(event.id);
    return reply.redirect(wantsToPublish(request.body) ? `${path}/publication` : `${path}?notice=saved`, 303);
  };
}

function refusedFields(error: StartInPastError | EventStartedError | StartAndVenueLockedError | CapacityBelowOccupiedError) {
  if (error instanceof CapacityBelowOccupiedError) {
    return capacityBelowOccupied(error.occupied);
  }
  return error instanceof StartAndVenueLockedError ? startAndVenueLocked : startInPast;
}

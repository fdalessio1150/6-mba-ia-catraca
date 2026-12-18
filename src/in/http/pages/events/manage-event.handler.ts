import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  EventCancelledError,
  EventStartedError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';
import { closedForEditing, type Event } from '@/app/events/event.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { CapacityBelowOccupiedError, TicketNotFoundError } from '@/app/sales/errors.js';
import type { GetTicketUseCase } from '@/app/sales/get-ticket.usecase.js';
import type { UpdateEventUseCase } from '@/app/sales/update-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { eventPath, readEventNotice } from '@/in/http/pages/events/event.model.js';
import {
  capacityBelowOccupied,
  eventFormView,
  readEditForm,
  savedEventFormView,
  startAndVenueLocked,
  startInPast,
  wantsToPublish,
} from '@/in/http/pages/events/event-form.model.js';
import { type ManageEventPage, ownedEvent } from '@/in/http/pages/events/event-page.js';
import { allowedResult, type CheckInResult, readCheckedIn } from '@/in/http/pages/sales/check-in.model.js';

/** The page of one event, and the form that edits it. */
export class ManageEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly updateEvent: UpdateEventUseCase,
    private readonly getTicket: GetTicketUseCase,
    private readonly page: ManageEventPage,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    return this.page.send(reply, event, savedEventFormView(event), {
      notice: readEventNotice(request.query, event),
      checkIn: await this.checkedIn(event, request.query),
    });
  };

  /** The entry of `?checked-in=`, where "Entrada liberada" leads; any other id is ignored, without a word (A4 of F06). */
  private async checkedIn(event: Event, query: unknown): Promise<CheckInResult | undefined> {
    const ticketId = readCheckedIn(query);
    if (ticketId === undefined) {
      return undefined;
    }
    try {
      return allowedResult(await this.getTicket.execute({ ticketId }), event.id);
    } catch (error) {
      if (error instanceof TicketNotFoundError) {
        return undefined;
      }
      throw error;
    }
  }

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    // Before the fields: the event of another organizer is not found, whatever was sent (R13).
    const event = await ownedEvent(this.getEvent, request);
    const now = new Date();
    if (event.status === 'cancelled') {
      return this.page.sendCancelledRefusal(reply, event);
    }
    // The page shows the refusal of a started event in place of the form, and no message of a field.
    if (closedForEditing(event, now)) {
      return this.page.send(reply.code(422), event, eventFormView(request.body));
    }
    const form = readEditForm(request.body, event, now);
    if (form.fields === undefined) {
      return this.page.send(reply.code(422), event, eventFormView(request.body, form.errors));
    }
    const input = { id: event.id, organizerId: event.organizerId };
    try {
      await this.updateEvent.execute({
        ...input,
        ...form.fields,
        signal: requestDeadline(request),
      });
    } catch (error) {
      // Cancelled since it was read: the page shows it as it is now.
      if (error instanceof EventCancelledError) {
        const { event: current } = await this.getEvent.execute(input);
        return this.page.sendCancelledRefusal(reply, current);
      }
      if (
        error instanceof StartInPastError ||
        error instanceof EventStartedError ||
        error instanceof StartAndVenueLockedError ||
        error instanceof CapacityBelowOccupiedError
      ) {
        // The event may have been published since it was read: the page shows it as it is now.
        const { event: current } = await this.getEvent.execute(input);
        const errors = refusedFields(error);
        return this.page.send(reply.code(422), current, eventFormView(request.body, errors));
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

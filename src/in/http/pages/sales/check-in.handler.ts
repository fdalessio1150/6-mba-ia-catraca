import type { FastifyReply, FastifyRequest } from 'fastify';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import type { CheckInTicketUseCase } from '@/app/sales/check-in-ticket.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, readEventId } from '@/in/http/pages/events/event.model.js';
import { savedEventFormView } from '@/in/http/pages/events/event-form.model.js';
import { sendManageEventPage } from '@/in/http/pages/events/event-page.js';
import { checkedInPath, readTypedCode, submittedResult } from '@/in/http/pages/sales/check-in.model.js';

/** The check-in at the door, from the management page of the event (R10). */
export class CheckInHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly checkInTicket: CheckInTicketUseCase,
  ) {}

  /** The address of the form has no page of its own: whoever comes back to it after logging in goes to the event (A5). */
  readonly redirect = (request: FastifyRequest, reply: FastifyReply): FastifyReply =>
    reply.redirect(eventPath(readEventId(request.params)), 303);

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const input = { eventId: readEventId(request.params), organizerId: requireUser(request).id };
    const code = readTypedCode(request.body);
    const { outcome, ticketId } = await this.checkInTicket.execute({
      ...input,
      code,
      signal: requestDeadline(request),
    });
    // Never the code that was typed: a valid one is what lets someone in (A12 of the spec of F06).
    request.log.info({ eventId: input.eventId, outcome, ticketId }, 'check-in');
    if (outcome === 'allowed' && ticketId !== undefined) {
      return reply.redirect(checkedInPath(input.eventId, ticketId), 303);
    }
    const { event } = await this.getEvent.execute({ id: input.eventId, organizerId: input.organizerId });
    return sendManageEventPage(reply.code(422), event, savedEventFormView(event), {
      checkIn: submittedResult(outcome, code),
    });
  };
}

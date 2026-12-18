import type { FastifyReply, FastifyRequest } from 'fastify';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import type { CancelEventUseCase } from '@/app/sales/cancel-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import { ownedEvent } from '@/in/http/pages/events/event-page.js';

/** Only the confirmation cancels, and it receives no field (A2 of the spec of F07). */
export class CancelEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly cancelEvent: CancelEventUseCase,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    return reply.view('cancel-event.ejs', { title: 'Cancelar evento', event: eventView(event) });
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const eventId = readEventId(request.params);
    const { cancelled, refunded, cancelledTickets } = await this.cancelEvent.execute({
      eventId,
      organizerId: requireUser(request).id,
      signal: requestDeadline(request),
    });
    // Cancelling again changed nothing, and has nothing to tell (A14 of the spec of F07).
    if (cancelled) {
      request.log.info({ eventId, refunded, cancelledTickets }, 'event cancelled');
    }
    return reply.redirect(`${eventPath(eventId)}?notice=cancelled`, 303);
  };
}

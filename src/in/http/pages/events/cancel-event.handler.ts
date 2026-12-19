import type { FastifyReply, FastifyRequest } from 'fastify';
import { DraftCancellationError } from '@/app/events/errors.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import type { CancelEventOutput } from '@/app/sales/cancel-event.dto.js';
import type { CancelEventUseCase } from '@/app/sales/cancel-event.usecase.js';
import { requestDeadline } from '@/in/http/deadline.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventPath, eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import { savedEventFormView } from '@/in/http/pages/events/event-form.model.js';
import { type ManageEventPage, ownedEvent } from '@/in/http/pages/events/event-page.js';

const draftCancellationRefused = 'Rascunho não se cancela: para tirá-lo da lista, exclua-o.';

/** Only the confirmation cancels, and it receives no field (A2 of the spec of F07). */
export class CancelEventHandler {
  constructor(
    private readonly getEvent: GetEventUseCase,
    private readonly cancelEvent: CancelEventUseCase,
    private readonly page: ManageEventPage,
  ) {}

  readonly show = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const event = await ownedEvent(this.getEvent, request);
    if (event.status !== 'published') {
      return reply.redirect(eventPath(event.id), 303);
    }
    return reply.view('cancel-event.ejs', { title: 'Cancelar evento', event: eventView(event) });
  };

  readonly submit = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const eventId = readEventId(request.params);
    const organizerId = requireUser(request).id;
    let output: CancelEventOutput;
    try {
      output = await this.cancelEvent.execute({ eventId, organizerId, signal: requestDeadline(request) });
    } catch (error) {
      if (error instanceof DraftCancellationError) {
        const { event } = await this.getEvent.execute({ id: eventId, organizerId });
        return this.page.send(reply.code(422), event, savedEventFormView(event), {
          refusal: draftCancellationRefused,
        });
      }
      throw error;
    }
    const { cancelled, refunded, cancelledTickets } = output;
    // Cancelling again changed nothing, and has nothing to tell (A14 of the spec of F07).
    if (cancelled) {
      request.log.info({ eventId, refunded, cancelledTickets }, 'event cancelled');
    }
    return reply.redirect(`${eventPath(eventId)}?notice=cancelled`, 303);
  };
}

import type { FastifyReply, FastifyRequest } from 'fastify';
import { closedForEditing, type Event } from '@/app/events/event.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import type { eventFormView } from '@/in/http/pages/events/event-form.model.js';

type FormView = ReturnType<typeof eventFormView>;

/** The event in the address, if it belongs to the organizer logged in; otherwise, the page of "not found" (R13). */
export async function ownedEvent(getEvent: GetEventUseCase, request: FastifyRequest): Promise<Event> {
  const { event } = await getEvent.execute({ id: readEventId(request.params), organizerId: requireUser(request).id });
  return event;
}

/** At the top of the page: `notice`, what has happened; `refusal`, an operation refused that is not of a field. */
type PageMessages = Readonly<{ notice?: string; refusal?: string }>;

/**
 * The page of one event: its saved data at the top, which do not change when the form comes back with errors. A
 * started event has no form. The time is read here, after any decision of the handler, so that once started it stays so.
 */
export function sendManageEventPage(
  reply: FastifyReply,
  event: Event,
  form: FormView,
  { notice = '', refusal = '' }: PageMessages = {},
): FastifyReply {
  const editable = !closedForEditing(event, new Date());
  return reply.view('manage-event.ejs', { title: event.name, event: eventView(event), editable, notice, refusal, ...form });
}

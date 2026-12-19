import type { FastifyReply, FastifyRequest } from 'fastify';
import type { GetDashboardUseCase } from '@/app/dashboard/get-dashboard.usecase.js';
import { closedForEditing, type Event } from '@/app/events/event.js';
import type { GetEventUseCase } from '@/app/events/get-event.usecase.js';
import { requireUser } from '@/in/http/pages/area.js';
import { dashboardView } from '@/in/http/pages/dashboard/dashboard.model.js';
import { eventView, readEventId } from '@/in/http/pages/events/event.model.js';
import { type eventFormView, savedEventFormView } from '@/in/http/pages/events/event-form.model.js';
import type { CheckInResult } from '@/in/http/pages/sales/check-in.model.js';

const cancelledRefused = 'O evento foi cancelado e não pode mais ser alterado.';
const startedRefused = 'O evento já começou e não pode mais ser editado.';

type FormView = ReturnType<typeof eventFormView>;

/** The event in the address, if it belongs to the organizer logged in; otherwise, the page of "not found" (R13). */
export async function ownedEvent(getEvent: GetEventUseCase, request: FastifyRequest): Promise<Event> {
  const { event } = await getEvent.execute({ id: readEventId(request.params), organizerId: requireUser(request).id });
  return event;
}

/**
 * At the top of the page: `notice`, what has happened; `refusal`, an operation refused that is not of a field. In the
 * check-in section: `checkIn`, what the last check-in answered.
 */
type PageMessages = Readonly<{ notice?: string; refusal?: string; checkIn?: CheckInResult | undefined }>;

/**
 * The page of one event, for every handler that answers with it: none has to remember the dashboard, which is read each
 * time the page is sent, also with a refusal (A6 of the spec of F08).
 */
export class ManageEventPage {
  constructor(private readonly getDashboard: GetDashboardUseCase) {}

  /**
   * Its saved data at the top, which do not change when the form comes back with errors. A cancelled or started event has
   * the reason in place of the form. The time is read here, after any decision of the handler, so that once started it
   * stays so. A published event has the check-in, before and after its start (A1 of the spec of F06), and a cancelled one
   * too (A10 of the spec of F07); a draft, only with a result. The dashboard is there whatever the status (RN-06).
   */
  async send(
    reply: FastifyReply,
    event: Event,
    form: FormView,
    { notice = '', refusal = '', checkIn }: PageMessages = {},
  ): Promise<FastifyReply> {
    const { dashboard } = await this.getDashboard.execute({ eventId: event.id, organizerId: event.organizerId });
    return reply.view('manage-event.ejs', {
      title: event.name,
      event: eventView(event),
      closed: closedReason(event, new Date()),
      notice,
      refusal,
      // A code sent straight to a draft has its answer too, in the section that only it opens (M11 of F06).
      checkIn: { open: event.status !== 'draft' || checkIn !== undefined, result: checkIn ?? null },
      dashboard: dashboardView(dashboard),
      ...form,
    });
  }

  /** The refusal of any change sent to a cancelled event: without what was typed, nor any message of a field. */
  sendCancelledRefusal(reply: FastifyReply, event: Event): Promise<FastifyReply> {
    return this.send(reply.code(422), event, savedEventFormView(event), { refusal: cancelledRefused });
  }
}

/** What the page shows in place of the edit form. Empty if the event can be edited. */
function closedReason(event: Event, now: Date): string {
  if (!closedForEditing(event, now)) {
    return '';
  }
  return event.status === 'cancelled' ? cancelledRefused : startedRefused;
}

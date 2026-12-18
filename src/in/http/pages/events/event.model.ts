import { z } from 'zod';
import { EventNotFoundError } from '@/app/events/errors.js';
import { type Event, eventId, type EventStatus } from '@/app/events/event.js';
import { formatDateTime, formatMoney, formatWholeNumber } from '@/in/http/pages/format.js';

const statusLabels: Readonly<Record<EventStatus, string>> = {
  draft: 'Rascunho',
  published: 'Publicado',
  cancelled: 'Cancelado',
};

/** What each `?notice=` says at the top of the page, only in the page that the operation leads to. */
const notices = {
  event: new Map([
    ['created', 'Evento criado em rascunho.'],
    ['saved', 'Alterações salvas.'],
    ['published', 'Evento publicado.'],
    ['cancelled', 'Evento cancelado. Os ingressos confirmados foram estornados e os pendentes, cancelados.'],
  ]),
  list: new Map([['deleted', 'Rascunho excluído.']]),
} as const;

const withNotice = z.object({ notice: z.string() });

const withEventId = z.object({ id: eventId });

export function eventPath(id: string): string {
  return `/organizer/events/${id}`;
}

/** The id in the address of an event. One without the format belongs to no event, and does not reach the database. */
export function readEventId(params: unknown): string {
  const { data } = withEventId.safeParse(params);
  if (data === undefined) {
    throw new EventNotFoundError();
  }
  return data.id;
}

/** The saved data of an event, as the pages of its organizer show them. */
export function eventView(event: Event) {
  return {
    path: eventPath(event.id),
    name: event.name,
    published: event.status === 'published',
    status: statusLabels[event.status],
    startsAt: formatDateTime(event.startsAt),
    venue: event.venue,
    capacity: formatWholeNumber(event.capacity),
    price: formatMoney(event.priceCents),
  };
}

function requestedNotice(query: unknown): string {
  return withNotice.safeParse(query).data?.notice ?? '';
}

/** The notice of the list. Empty if the address asks for none, or for one of another page. */
export function readListNotice(query: unknown): string {
  return notices.list.get(requestedNotice(query)) ?? '';
}

/**
 * The notice of the management page of an event, as that of the list. That of the cancellation only shows if the event
 * is cancelled: an address written by hand does not announce it (A3 of the spec of F07).
 */
export function readEventNotice(query: unknown, event: Event): string {
  const requested = requestedNotice(query);
  if (requested === 'cancelled' && event.status !== 'cancelled') {
    return '';
  }
  return notices.event.get(requested) ?? '';
}

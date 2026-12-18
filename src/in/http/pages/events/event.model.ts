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

/** `page`: the management page of an event, or the list. Empty if the address asks for none, or for one of another page. */
export function readNotice(query: unknown, page: keyof typeof notices): string {
  return notices[page].get(withNotice.safeParse(query).data?.notice ?? '') ?? '';
}

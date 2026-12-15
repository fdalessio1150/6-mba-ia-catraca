import { z } from 'zod';
import { EventNotFoundError } from '@/app/events/errors.js';
import { type Event, eventId, type EventStatus } from '@/app/events/event.js';
import { formatDateTime, formatMoney, formatWholeNumber } from '@/in/http/pages/format.js';

const statusLabels: Readonly<Record<EventStatus, string>> = { draft: 'Rascunho', published: 'Publicado' };

/** What each `?notice=` says at the top of the page. */
const notices = new Map([
  ['created', 'Evento criado em rascunho.'],
  ['saved', 'Alterações salvas.'],
  ['published', 'Evento publicado.'],
  ['deleted', 'Rascunho excluído.'],
]);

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

/** Empty if the address asks for none, or for one that does not exist. */
export function readNotice(query: unknown): string {
  return notices.get(withNotice.safeParse(query).data?.notice ?? '') ?? '';
}

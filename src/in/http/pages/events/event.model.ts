import { z } from 'zod';
import type { Event, EventStatus } from '@/app/events/event.js';
import { formatDateTime, formatMoney, formatWholeNumber } from '@/in/http/pages/format.js';

const statusLabels: Readonly<Record<EventStatus, string>> = { draft: 'Rascunho', published: 'Publicado' };

/** What each `?notice=` says at the top of the page. */
const notices = new Map([['created', 'Evento criado em rascunho.']]);

const withNotice = z.object({ notice: z.string() });

export function eventPath(id: string): string {
  return `/organizer/events/${id}`;
}

/** The saved data of an event, as the pages of its organizer show them. */
export function eventView(event: Event) {
  return {
    path: eventPath(event.id),
    name: event.name,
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

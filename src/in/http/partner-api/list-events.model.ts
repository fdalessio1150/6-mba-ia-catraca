import type { EventOnSale } from '@/app/sales/list-events-on-sale.dto.js';

/** What the partner receives of each event on sale, and no field more (A7 of the spec of F04). */
export type EventOnSaleResponse = Readonly<{
  id: string;
  name: string;
  startsAt: string;
  priceCents: number;
  availableSeats: number;
}>;

const brasiliaOffsetMs = -3 * 60 * 60 * 1000;

/** "2026-12-05T21:00:00-03:00": Brasília has no summer time (A5 of the architecture), and the seconds go without the milliseconds. */
function brasiliaTime(instant: Date): string {
  return `${new Date(instant.getTime() + brasiliaOffsetMs).toISOString().slice(0, 19)}-03:00`;
}

export function listEventsResponse(events: readonly EventOnSale[]): EventOnSaleResponse[] {
  return events.map(({ event, availableSeats }) => ({
    id: event.id,
    name: event.name,
    startsAt: brasiliaTime(event.startsAt),
    priceCents: event.priceCents,
    availableSeats,
  }));
}

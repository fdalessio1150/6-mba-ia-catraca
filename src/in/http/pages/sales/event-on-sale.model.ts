import type { EventOnSale } from '@/app/sales/list-events-on-sale.dto.js';
import { formatDateTime, formatMoney } from '@/in/http/pages/format.js';

/** The public page of an event, where it is bought. */
function eventOnSalePath(id: string): string {
  return `/events/${id}`;
}

/** An event on sale as the public pages show it: no seat count (PRD, "Fora de escopo"), only whether it is sold out. */
export function eventOnSaleView({ event, availableSeats }: EventOnSale) {
  return {
    path: eventOnSalePath(event.id),
    name: event.name,
    startsAt: formatDateTime(event.startsAt),
    venue: event.venue,
    price: formatMoney(event.priceCents),
    soldOut: availableSeats === 0,
  };
}

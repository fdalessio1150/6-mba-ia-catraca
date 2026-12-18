import { z } from 'zod';
import type { EventOnSale } from '@/app/sales/list-events-on-sale.dto.js';
import { nextQuery } from '@/in/http/pages/destination.js';
import { formatDateTime, formatMoney } from '@/in/http/pages/format.js';
import type { Viewer } from '@/in/http/pages/viewer.js';

/** A5 of the spec of F05: the same for every event that is not on sale, with nothing of it. */
export const notOnSaleMessage = 'Este evento não está à venda.';

const withId = z.object({ id: z.string() });

/** The public page of an event, where it is bought. */
export function eventOnSalePath(id: string): string {
  return `/events/${id}`;
}

/** The id in the address, as it came: the use case refuses one without the format, before the database. */
export function readEventOnSaleId(params: unknown): string {
  return withId.safeParse(params).data?.id ?? '';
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

/** What the page of the event shows in place of the purchase. */
type PurchaseArea = 'sold-out' | 'visitor' | 'organizer' | 'participant';

/** The first that holds, in the order of A3 of the spec of F05. */
function purchaseArea(soldOut: boolean, viewer: Viewer | undefined): PurchaseArea {
  if (soldOut) {
    return 'sold-out';
  }
  if (viewer?.kind !== 'user') {
    return 'visitor';
  }
  return viewer.role;
}

/**
 * Why a purchase came back to the page: `soldOut` when the purchase found no seat (A7), even if one was freed since;
 * `cardError` is the message of the field, which only the participant sees, and never with the event sold out (A6).
 */
type PurchaseRefusal = Readonly<{ soldOut?: true; cardError?: string }>;

/** What event.ejs receives. */
export function eventPageView(eventOnSale: EventOnSale, viewer: Viewer | undefined, refusal: PurchaseRefusal = {}) {
  const event = eventOnSaleView(eventOnSale);
  return {
    title: event.name,
    event,
    purchase: purchaseArea(event.soldOut || refusal.soldOut === true, viewer),
    // The visitor who logs in or signs up comes back to the event (PRD A18).
    nextQuery: nextQuery(event.path),
    cardError: refusal.cardError ?? '',
  };
}

/** What error.ejs receives for an event that is not on sale: nothing of it, so that no one learns whether it exists (R13). */
export function notOnSalePageView(message: string) {
  return { title: message.replace(/\.$/, ''), message };
}

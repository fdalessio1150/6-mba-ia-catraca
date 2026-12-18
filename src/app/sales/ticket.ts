import { randomBytes, randomInt } from 'node:crypto';
import { z } from 'zod';
import type { Event } from '@/app/events/event.js';

/**
 * Only `pending` and `confirmed` hold a seat (R05, R08). `cancelled` and `refunded` are what the two become when the event
 * is cancelled (R11), and nothing takes a ticket out of them.
 */
export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';

/** Who bought: the e-mail that the partner gave, or the account of the participant, never both. */
export type Buyer = Readonly<{ email: string }> | Readonly<{ accountId: string }>;

export type Ticket = Readonly<{
  id: string;
  eventId: string;
  code: string;
  status: TicketStatus;
  /** What the event cost when it was bought (R12). */
  priceCents: number;
  buyer: Buyer;
  /** When the check-in was made (F06); `null` until then. */
  checkedInAt: Date | null;
}>;

/** `tkt_` and 16 characters: another text is the id of no ticket, and may have what the database refuses. */
export const ticketId = z.string().regex(/^tkt_[\w-]{16}$/);

/**
 * R05: the seats that are left, with the ones taken by pending and confirmed tickets already counted. A cancelled event has
 * none, whatever its capacity.
 */
export function availableSeats(event: Pick<Event, 'capacity' | 'status'>, occupied: number): number {
  return event.status === 'cancelled' ? 0 : Math.max(0, event.capacity - occupied);
}

/** R06: 16 digits in a row, which is all the gateway needs. No check digit: 4000000000000002 must be valid. */
export const cardNumber = z.string().regex(/^\d{16}$/);

/** As it came, without trimming or changing the case (A4 of the spec of F04). */
export const buyerEmail = z.email().max(254);

/** No 0, O, 1 or I (R09). */
export const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode(): string {
  return Array.from({ length: 8 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');
}

/** Unique by the constraint of the database, not by this: a clash undoes the purchase (A9 of the spec of F04). */
export function createPendingTicket(event: Event, buyer: Buyer): Ticket {
  return {
    id: `tkt_${randomBytes(12).toString('base64url')}`,
    eventId: event.id,
    code: newCode(),
    status: 'pending',
    priceCents: event.priceCents,
    buyer,
    checkedInAt: null,
  };
}

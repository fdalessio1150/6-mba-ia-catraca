import { z } from 'zod';
import { codeAlphabet, type Ticket } from '@/app/sales/ticket.js';

/** What a check-in answers, one for each message of R10. F07 adds the cancelled event. */
export type CheckInOutcome = 'allowed' | 'invalid' | 'not_confirmed' | 'already_used';

const codeFormat = new RegExp(`^[${codeAlphabet}]{8}$`);

/**
 * The code as typed at the door, as a code is written: without the spaces at the ends (any space of Unicode, as `trim`)
 * and with `a` to `z` in capitals, and no other letter, so that `ſ` does not become `S` (A6 of the spec of F06). It is
 * also how the page shows what was typed (A3).
 */
export function convertTypedCode(typed: string): string {
  return typed.trim().replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

/**
 * The code as typed at the door, turned into the code of a ticket by `convertTypedCode`. Then 8 characters of the
 * alphabet of the code (R09), which also refuses a control character before it reaches the database, which refuses the
 * null one (A7).
 */
export const ticketCode = z.string().transform(convertTypedCode).pipe(z.string().regex(codeFormat));

/**
 * R10, in its order: the first true situation decides. `ticket` is the one with the code in this event; `undefined`
 * when the code does not exist or belongs to another event, which come first.
 */
export function checkInOutcome(ticket: Ticket | undefined): CheckInOutcome {
  if (ticket === undefined) {
    return 'invalid';
  }
  if (ticket.status !== 'confirmed') {
    return 'not_confirmed';
  }
  return ticket.checkedInAt === null ? 'allowed' : 'already_used';
}

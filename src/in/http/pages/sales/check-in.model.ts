import { z } from 'zod';
import { type CheckInOutcome, convertTypedCode } from '@/app/sales/check-in.js';
import type { GetTicketOutput } from '@/app/sales/get-ticket.dto.js';
import { eventPath } from '@/in/http/pages/events/event.model.js';

/**
 * What the check-in section shows above the field: the message of R10 and the code, already converted, `''` for none
 * (A3); and `value`, what the field brings back, as it was typed (A4).
 */
export type CheckInResult = Readonly<{ message: string; allowed: boolean; code: string; value: string }>;

/** Exactly as in R10. */
const messages: Readonly<Record<CheckInOutcome, string>> = {
  allowed: 'Entrada liberada',
  invalid: 'Ingresso inválido para este evento',
  event_cancelled: 'Evento cancelado',
  not_confirmed: 'Ingresso não confirmado',
  already_used: 'Ingresso já utilizado',
};

const withCode = z.object({ code: z.string() });

const withCheckedIn = z.object({ 'checked-in': z.string() });

/** The code as it was typed; `''` if the form sent none, or sent it twice. The use case converts it. */
export function readTypedCode(body: unknown): string {
  return withCode.safeParse(body).data?.code ?? '';
}

/** Where "Entrada liberada" leads: the management page, which the F5 opens again without sending the code (A4). */
export function checkedInPath(eventId: string, ticketId: string): string {
  return `${eventPath(eventId)}?checked-in=${ticketId}`;
}

/** The id in `?checked-in=`, or `undefined` if there is none, or more than one. */
export function readCheckedIn(query: unknown): string | undefined {
  return withCheckedIn.safeParse(query).data?.['checked-in'];
}

/**
 * "Entrada liberada" only for a confirmed ticket of this event that has passed the check-in, with the code of the ticket
 * and not of the address: an address made by hand does not tell of an entry that did not happen (A4), nor an old one of an
 * entry to an event since cancelled, whose ticket was refunded (A17 of the spec of F07).
 */
export function allowedResult(ticket: GetTicketOutput, eventId: string): CheckInResult | undefined {
  return ticket.eventId === eventId && ticket.status === 'confirmed' && ticket.checkedIn
    ? { message: messages.allowed, allowed: true, code: ticket.code, value: '' }
    : undefined;
}

/** What the page answers to a code sent and not let in: the message, the code as a code is written, and the field as typed. */
export function submittedResult(outcome: CheckInOutcome, typed: string): CheckInResult {
  return { message: messages[outcome], allowed: outcome === 'allowed', code: convertTypedCode(typed), value: typed };
}

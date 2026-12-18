import { z } from 'zod';
import type { ListMyTicketsOutput } from '@/app/sales/list-my-tickets.dto.js';
import { formatDateTime } from '@/in/http/pages/format.js';
import { eventOnSalePath } from '@/in/http/pages/sales/event-on-sale.model.js';
import { ticketStatusLabel } from '@/in/http/pages/sales/ticket-status.js';

const withTicket = z.object({ ticket: z.string() });

/** The `?ticket=` of the address, as it came, or nothing: only a ticket of the list is highlighted (A10 of the spec of F05). */
export function readHighlightedTicket(query: unknown): string {
  return withTicket.safeParse(query).data?.ticket ?? '';
}

/** What my-tickets.ejs receives: neither the price nor the check-in (A12 of the spec of F05). */
export function myTicketsView({ tickets }: ListMyTicketsOutput, highlighted: string) {
  return {
    title: 'Meus ingressos',
    tickets: tickets.map(({ ticket, event }) => ({
      // The page of the event, which gives the 404 of A5 when the event is no longer on sale (A12).
      eventPath: eventOnSalePath(event.id),
      eventName: event.name,
      startsAt: formatDateTime(event.startsAt),
      status: ticketStatusLabel(ticket.status),
      code: ticket.code,
      // The notice depends on the status, and not on the highlight (A10).
      pending: ticket.status === 'pending',
      // Why the ticket is declined, with the event on sale or not (A8 of the spec of F07).
      declined: ticket.status === 'declined',
      // In every ticket of the cancelled event: alone, "Cancelado" could seem an act of the participant (A8 of the spec of
      // F07).
      eventCancelled: event.status === 'cancelled',
      highlighted: ticket.id === highlighted,
    })),
  };
}

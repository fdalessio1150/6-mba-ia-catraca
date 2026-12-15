import type { TicketStatus } from '@/app/sales/ticket.js';

export type GetTicketInput = Readonly<{ ticketId: string }>;

export type GetTicketOutput = Readonly<{
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatus;
  checkedIn: boolean;
}>;

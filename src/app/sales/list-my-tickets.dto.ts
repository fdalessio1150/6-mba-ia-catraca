import type { TicketOfAccount } from '@/app/sales/ticket.repository.js';

export type ListMyTicketsInput = Readonly<{ accountId: string }>;

export type ListMyTicketsOutput = Readonly<{ tickets: readonly TicketOfAccount[] }>;

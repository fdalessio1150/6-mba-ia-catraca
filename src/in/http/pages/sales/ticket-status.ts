import type { TicketStatus } from '@/app/sales/ticket.js';

/** A13 of the spec of F05, in one place: a status without a label does not compile. */
const labels: Readonly<Record<TicketStatus, string>> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  cancelled: 'Cancelado',
  refunded: 'Estornado',
};

export function ticketStatusLabel(status: TicketStatus): string {
  return labels[status];
}

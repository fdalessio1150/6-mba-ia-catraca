import { z } from 'zod';
import type { PurchaseTicketOutput } from '@/app/sales/purchase-ticket.dto.js';
import { buyerEmail, cardNumber } from '@/app/sales/ticket.js';

/** The body of the purchase. A field that is not here is ignored (A3 of the spec of F04). */
export const purchaseRequest = z.object({ buyerEmail, cardNumber });

export type PurchaseResponse = Readonly<{ ticketId: string; code: string; status: string }>;

export function purchaseResponse({ ticketId, code, status }: PurchaseTicketOutput): PurchaseResponse {
  return { ticketId, code, status };
}

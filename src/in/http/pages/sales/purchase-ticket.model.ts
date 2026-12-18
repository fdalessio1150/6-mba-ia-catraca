import { z } from 'zod';
import { cardNumber } from '@/app/sales/ticket.js';

/** A4 of the spec of F05. */
export const invalidCardMessage = 'Informe os 16 números do cartão.';

/** A4 of the spec of F05: the purchase of an event that is not on sale, with nothing of it (A5). */
export const noLongerOnSaleMessage = 'Este evento não está mais à venda.';

/** The rule of `app/sales/`, as the API: a space or a dash also refuses, without JavaScript (A8 of the spec of F05). */
const purchaseForm = z.object({ cardNumber });

/** The card of the form, or `undefined` if it is missing or invalid. The body is undefined when the form has none. */
export function readCardNumber(body: unknown): string | undefined {
  return purchaseForm.safeParse(body ?? {}).data?.cardNumber;
}

/** Where an accepted purchase leads: "Meus ingressos", with the ticket highlighted (A10 of the spec of F05). */
export function purchasedTicketPath(ticketId: string): string {
  return `/my-tickets?ticket=${encodeURIComponent(ticketId)}`;
}

import type { TicketStatus } from '@/app/sales/ticket.js';

export type ApplyDuePaymentInput = Readonly<{
  /**
   * The tickets that the sweep already took. The use case adds the one it takes, so that a charge whose answer failed to
   * be applied is not taken again in the same sweep (A12 of the spec of F04).
   */
  taken: Set<string>;
}>;

export type ApplyDuePaymentOutput =
  | Readonly<{ result: 'nothing-to-do' }>
  /** The ticket left `pending` for `status`. */
  | Readonly<{ result: 'applied'; ticketId: string; status: TicketStatus }>
  /** The ticket had already left `pending`: nothing changed. */
  | Readonly<{ result: 'ignored'; ticketId: string }>;

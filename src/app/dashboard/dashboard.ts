import { availableSeats } from '@/app/sales/ticket.js';
import type { EventSales } from '@/app/sales/ticket.repository.js';

/** The six numbers of R12. */
export type Dashboard = Readonly<{
  confirmed: number;
  pending: number;
  checkedIn: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
}>;

/** Every number is of the same moment, so that they add up among themselves (A8 of the spec of F08). */
export function dashboardOf(sales: EventSales): Dashboard {
  const { confirmed, pending, checkedIn, revenueCents, refunded } = sales;
  return {
    confirmed,
    pending,
    checkedIn,
    availableSeats: availableSeats(sales.event, sales.occupied),
    revenueCents,
    refunded,
  };
}

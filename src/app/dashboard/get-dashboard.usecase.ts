import { dashboardOf } from '@/app/dashboard/dashboard.js';
import type { GetDashboardInput, GetDashboardOutput } from '@/app/dashboard/get-dashboard.dto.js';
import { EventNotFoundError } from '@/app/events/errors.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';

export class GetDashboardUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
  ) {}

  /** The owner is checked before anything is counted: no one sees the numbers of another organizer (R13). */
  async execute({ eventId, organizerId }: GetDashboardInput): Promise<GetDashboardOutput> {
    if ((await this.events.findOwned(eventId, organizerId)) === undefined) {
      throw new EventNotFoundError();
    }
    const sales = await this.tickets.salesOf(eventId);
    // A draft deleted since the check above.
    if (sales === undefined) {
      throw new EventNotFoundError();
    }
    return { dashboard: dashboardOf(sales) };
  }
}

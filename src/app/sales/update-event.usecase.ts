import { EventNotFoundError } from '@/app/events/errors.js';
import { editEvent } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import { CapacityBelowOccupiedError } from '@/app/sales/errors.js';
import type { TicketRepository } from '@/app/sales/ticket.repository.js';
import type { UpdateEventInput } from '@/app/sales/update-event.dto.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/**
 * The only way to change the fields of an event. The status does not change, and a published one keeps its start and
 * venue. The capacity does not go below the seats taken (R03), counted with the event locked, as the purchase does.
 */
export class UpdateEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly tickets: TicketRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ id, organizerId, signal, ...fields }: UpdateEventInput): Promise<void> {
    await this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(id, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      // After the lock, so that the wait for it does not leave the time old.
      const edited = editEvent(event, fields, new Date());
      const occupied = (await this.tickets.occupiedSeats([id])).get(id) ?? 0;
      if (edited.capacity < occupied) {
        throw new CapacityBelowOccupiedError(occupied);
      }
      await this.events.update(edited);
    }, { signal });
  }
}

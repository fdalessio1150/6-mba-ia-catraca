import { EventNotFoundError } from '@/app/events/errors.js';
import { editEvent } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { UpdateEventInput } from '@/app/events/update-event.dto.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/** The only way to change the fields of an event. The status does not change, and a published one keeps its start and venue. */
export class UpdateEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ id, organizerId, ...fields }: UpdateEventInput): Promise<void> {
    await this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(id, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      // After the lock, so that the wait for it does not leave the time old.
      await this.events.update(editEvent(event, fields, new Date()));
    });
  }
}

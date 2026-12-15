import type { DeleteEventInput } from '@/app/events/delete-event.dto.js';
import { EventNotFoundError } from '@/app/events/errors.js';
import { deleteDraft } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/**
 * With the lock, a deletion and a publication of the same draft are decided one after the other: the second finds the
 * event published, and is refused, or finds no event.
 */
export class DeleteEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ id, organizerId, signal }: DeleteEventInput): Promise<void> {
    await this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(id, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      deleteDraft(event);
      await this.events.delete(event.id);
    }, { signal });
  }
}

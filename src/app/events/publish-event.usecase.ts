import { EventNotFoundError } from '@/app/events/errors.js';
import { publishEvent } from '@/app/events/event.js';
import type { EventRepository } from '@/app/events/event.repository.js';
import type { PublishEventInput } from '@/app/events/publish-event.dto.js';
import type { UnitOfWork } from '@/app/shared/unit-of-work.js';

/** Publishing an event already published changes nothing, and answers as the first time. */
export class PublishEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute({ id, organizerId, signal }: PublishEventInput): Promise<void> {
    await this.unitOfWork.run(async () => {
      const event = await this.events.lockOwned(id, organizerId);
      if (event === undefined) {
        throw new EventNotFoundError();
      }
      if (event.status === 'published') {
        return;
      }
      // After the lock, so that the wait for it does not leave the time old.
      await this.events.update(publishEvent(event, new Date()));
    }, { signal });
  }
}

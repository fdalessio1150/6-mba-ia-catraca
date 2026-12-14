import { randomBytes } from 'node:crypto';
import { z } from 'zod';

export type EventStatus = 'draft' | 'published';

export type Event = Readonly<{
  id: string;
  organizerId: string;
  name: string;
  startsAt: Date;
  venue: string;
  capacity: number;
  priceCents: number;
  status: EventStatus;
}>;

/** Without control characters: PostgreSQL refuses the null one, and the request would fail. */
const singleLine = z
  .string()
  .trim()
  .min(1)
  .regex(/^\P{Cc}*$/u);

/** What `createDraft` creates. Any other text is the id of no event, and may have what PostgreSQL refuses. */
export const eventId = z.string().regex(/^evt_[\w-]{16}$/);

export const eventName = singleLine.max(100);
export const venue = singleLine.max(200);

// With these limits, the revenue of a full event is still exact in a JavaScript number.
export const capacity = z.int().min(1).max(1_000_000);
export const priceCents = z.int().min(1).max(100_000_000);

export function createDraft(data: Omit<Event, 'id' | 'status'>): Event {
  return { ...data, id: `evt_${randomBytes(12).toString('base64url')}`, status: 'draft' };
}

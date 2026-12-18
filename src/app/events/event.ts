import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import {
  DraftCancellationError,
  EventCancelledError,
  EventStartedError,
  PublishedEventDeletionError,
  StartAndVenueLockedError,
  StartInPastError,
} from '@/app/events/errors.js';

export type EventStatus = 'draft' | 'published' | 'cancelled';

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

/**
 * Without control characters: PostgreSQL refuses the null one, and the request would fail.
 * With something visible: only invisible characters, such as the zero width space, show as empty.
 */
const singleLine = z
  .string()
  .trim()
  .min(1)
  .regex(/^\P{Cc}*$/u)
  .regex(/[\p{L}\p{N}\p{P}\p{S}]/u);

/** What `createDraft` creates. Any other text is the id of no event, and may have what PostgreSQL refuses. */
export const eventId = z.string().regex(/^evt_[\w-]{16}$/);

export const eventName = singleLine.max(100);
export const venue = singleLine.max(200);

// With these limits, the revenue of a full event is still exact in a JavaScript number.
export const capacity = z.int().min(1).max(1_000_000);
export const priceCents = z.int().min(1).max(100_000_000);

/** Without a minimum notice (R01). */
export function startsInFuture(startsAt: Date, now: Date): boolean {
  return startsAt > now;
}

export function createDraft(data: Omit<Event, 'id' | 'status'>, now: Date): Event {
  if (!startsInFuture(data.startsAt, now)) {
    throw new StartInPastError();
  }
  return { ...data, id: `evt_${randomBytes(12).toString('base64url')}`, status: 'draft' };
}

/** What the organizer types: everything but who owns the event and where it is in its life. */
export type EventFields = Omit<Event, 'id' | 'organizerId' | 'status'>;

/**
 * A cancelled event, for good (R11), or a published one that has started: its start does not change (RN-03), and R01
 * requires it in the future.
 */
export function closedForEditing(event: Event, now: Date): boolean {
  return event.status === 'cancelled' || (event.status === 'published' && !startsInFuture(event.startsAt, now));
}

/** Comes before any other refusal: nothing takes an event out of the cancellation (A7 of the spec of F07). */
function refuseCancelled(event: Event): void {
  if (event.status === 'cancelled') {
    throw new EventCancelledError();
  }
}

/** Who bought chose the start and the venue: a published event keeps them (RN-03). */
export function changesStartOrVenue(event: Event, sent: Pick<Event, 'startsAt' | 'venue'>): boolean {
  return (
    event.status === 'published' && (sent.startsAt.getTime() !== event.startsAt.getTime() || sent.venue !== event.venue)
  );
}

/**
 * The refusals of the event come first: that it was cancelled, that it has started, then another start or venue. A
 * draft whose start has passed is still edited, by moving the start to the future.
 */
export function editEvent(event: Event, fields: EventFields, now: Date): Event {
  refuseCancelled(event);
  if (closedForEditing(event, now)) {
    throw new EventStartedError();
  }
  if (changesStartOrVenue(event, fields)) {
    throw new StartAndVenueLockedError();
  }
  if (!startsInFuture(fields.startsAt, now)) {
    throw new StartInPastError();
  }
  return { ...event, ...fields };
}

/** Publishing a draft whose start has passed is refused (R01). */
export function publishEvent(event: Event, now: Date): Event {
  refuseCancelled(event);
  if (!startsInFuture(event.startsAt, now)) {
    throw new StartInPastError();
  }
  return { ...event, status: 'published' };
}

/**
 * Only a published event is cancelled, before or after its start, and for good (R11). `undefined` is "nothing to do": it
 * was already cancelled.
 */
export function cancelEvent(event: Event): Event | undefined {
  if (event.status === 'draft') {
    throw new DraftCancellationError();
  }
  return event.status === 'cancelled' ? undefined : { ...event, status: 'cancelled' };
}

/** Only a draft is deleted, whatever its start: no one but its owner has seen it. */
export function deleteDraft(event: Event): void {
  refuseCancelled(event);
  if (event.status !== 'draft') {
    throw new PublishedEventDeletionError();
  }
}

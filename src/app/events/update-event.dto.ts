import type { EventFields } from '@/app/events/event.js';

/**
 * The fields are already validated by the rules of event.ts. The start, and the status the event had when the form was
 * read, are checked again: time passes, and the event may be published in the meantime.
 */
export type UpdateEventInput = Readonly<{ id: string; organizerId: string }> & EventFields;

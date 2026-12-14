import type { Event } from '@/app/events/event.js';

/** The fields are already validated by the rules of event.ts. */
export type CreateEventInput = Omit<Event, 'id' | 'status'>;

export type CreateEventOutput = Readonly<{ id: string }>;

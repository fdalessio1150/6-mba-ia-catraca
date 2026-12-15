import type { Event } from '@/app/events/event.js';

/** The fields are already validated by the rules of event.ts. Only the start is checked again, because time passes. */
export type CreateEventInput = Omit<Event, 'id' | 'status'>;

export type CreateEventOutput = Readonly<{ id: string }>;

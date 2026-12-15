import type { EventFields } from '@/app/events/event.js';

/** The fields are already validated by the rules of event.ts. Only the start is checked again, because time passes. */
export type UpdateEventInput = Readonly<{ id: string; organizerId: string }> & EventFields;

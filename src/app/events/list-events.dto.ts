import type { Event } from '@/app/events/event.js';

export type ListEventsInput = Readonly<{ organizerId: string }>;

export type ListEventsOutput = Readonly<{ events: readonly Event[] }>;

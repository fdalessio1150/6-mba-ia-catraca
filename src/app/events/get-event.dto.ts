import type { Event } from '@/app/events/event.js';

export type GetEventInput = Readonly<{ id: string; organizerId: string }>;

export type GetEventOutput = Readonly<{ event: Event }>;

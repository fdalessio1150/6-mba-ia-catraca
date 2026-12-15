import type { Event } from '@/app/events/event.js';

export type EventOnSale = Readonly<{ event: Event; availableSeats: number }>;

export type ListEventsOnSaleOutput = Readonly<{ events: readonly EventOnSale[] }>;

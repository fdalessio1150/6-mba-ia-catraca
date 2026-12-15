import type { EventStatus } from '@/app/events/event.js';

export type EventRow = Readonly<{
  id: string;
  organizer_id: string;
  name: string;
  venue: string;
  starts_at: Date;
  capacity: number;
  price_cents: number;
  status: EventStatus;
}>;

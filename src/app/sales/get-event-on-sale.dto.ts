import type { EventOnSale } from '@/app/sales/list-events-on-sale.dto.js';

export type GetEventOnSaleInput = Readonly<{ eventId: string }>;

export type GetEventOnSaleOutput = EventOnSale;

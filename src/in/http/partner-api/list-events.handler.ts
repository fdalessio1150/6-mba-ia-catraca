import type { ListEventsOnSaleUseCase } from '@/app/sales/list-events-on-sale.usecase.js';
import { type EventOnSaleResponse, listEventsResponse } from '@/in/http/partner-api/list-events.model.js';

export class ListEventsHandler {
  constructor(private readonly listEventsOnSale: ListEventsOnSaleUseCase) {}

  readonly handle = async (): Promise<EventOnSaleResponse[]> => {
    const { events } = await this.listEventsOnSale.execute();
    return listEventsResponse(events);
  };
}

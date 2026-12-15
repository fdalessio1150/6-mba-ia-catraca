export interface TicketRepository {
  /**
   * The seats taken in each of the events: the pending and confirmed tickets (R05), the only place that counts them.
   * An event with none is not in the answer. With the event locked, the count is the one that decides.
   */
  occupiedSeats(eventIds: readonly string[]): Promise<ReadonlyMap<string, number>>;
}

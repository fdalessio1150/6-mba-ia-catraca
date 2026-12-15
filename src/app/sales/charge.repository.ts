/** The answer of the gateway to a purchase, kept until the worker applies it. */
export type Charge = Readonly<{ ticketId: string; approved: boolean; respondAt: Date }>;

export interface ChargeRepository {
  /** A new charge, of a ticket that was saved in the same transaction. */
  save(charge: Charge): Promise<void>;
  /**
   * The charge that is due and not applied yet, by the clock of the database, held until the open transaction ends. One
   * that another transaction holds is skipped, not waited for, so two workers never take the same. `excluded` are the
   * tickets that the sweep already took.
   */
  lockNextDue(excluded: ReadonlySet<string>): Promise<Charge | undefined>;
  /** The answer of the gateway was applied, or was no longer needed. */
  markProcessed(ticketId: string): Promise<void>;
}

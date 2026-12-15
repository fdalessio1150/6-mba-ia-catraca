/** The answer of the gateway to a purchase, kept until the worker applies it. */
export type Charge = Readonly<{ ticketId: string; approved: boolean; respondAt: Date }>;

export interface ChargeRepository {
  /** A new charge, of a ticket that was saved in the same transaction. */
  save(charge: Charge): Promise<void>;
}

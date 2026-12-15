/** What the gateway answers, and when. */
export type PaymentDecision = Readonly<{ approved: boolean; respondAt: Date }>;

/** The card number goes no further than this port: nothing keeps it (A9 of the architecture). */
export interface PaymentGateway {
  decide(cardNumber: string, now: Date): PaymentDecision;
}

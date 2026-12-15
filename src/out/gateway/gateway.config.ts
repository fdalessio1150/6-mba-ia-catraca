export type GatewayConfig = Readonly<{
  /** Multiplies the delay of the answer: 1 in the default mode, less in the gates (A11 of the spec of F04). */
  delayFactor: number;
}>;

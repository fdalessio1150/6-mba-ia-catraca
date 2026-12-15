import type { PaymentDecision, PaymentGateway } from '@/app/sales/payment.gateway.js';
import type { GatewayConfig } from '@/out/gateway/gateway.config.js';

type Answer = Readonly<{ approved: boolean; minSeconds: number; maxSeconds: number }>;

/**
 * The table of the draft, by the last four digits. The delays stay inside it with room for the worker to answer in
 * time: the fast ones below 5 s, the slow ones never before 30 s (A7 of the architecture).
 */
const fastApproved: Answer = { approved: true, minSeconds: 2, maxSeconds: 4 };
const fastDeclined: Answer = { approved: false, minSeconds: 2, maxSeconds: 4 };
const slowApproved: Answer = { approved: true, minSeconds: 30, maxSeconds: 38 };
const slowDeclined: Answer = { approved: false, minSeconds: 30, maxSeconds: 38 };

const byLastDigits: Readonly<Record<string, Answer>> = {
  '0001': fastApproved,
  '0002': fastDeclined,
  '0003': slowApproved,
  '0004': slowDeclined,
};

/** Decides in memory, so that the purchase has nothing to wait for (D5). `random` returns a number in [0, 1). */
export class PaymentSimulatedGateway implements PaymentGateway {
  constructor(
    private readonly config: GatewayConfig,
    private readonly random: () => number,
  ) {}

  decide(cardNumber: string, now: Date): PaymentDecision {
    const { approved, minSeconds, maxSeconds } = byLastDigits[cardNumber.slice(-4)] ?? fastDeclined;
    const seconds = minSeconds + this.random() * (maxSeconds - minSeconds);
    return { approved, respondAt: new Date(now.getTime() + seconds * this.config.delayFactor * 1000) };
  }
}

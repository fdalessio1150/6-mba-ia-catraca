import type { ApplyDuePaymentUseCase } from '@/app/sales/apply-due-payment.usecase.js';
import type { WorkerConfig } from '@/in/worker/worker.config.js';

/** What the worker needs of a logger: the one of Fastify serves, and it already reduces `err` (see `createServer`). */
export type WorkerLog = Readonly<{
  info(fields: object, message: string): void;
  error(fields: object, message: string): void;
}>;

/**
 * Answers the charges that are due, a sweep after the other, in the process of the app (D5). It knows no transaction: the
 * use case opens it for each charge.
 */
export class PaymentWorker {
  #running: Promise<void> | undefined;
  #stopped = false;
  /** Ends the pause between sweeps, which `stop` does not need to wait for. */
  #wake: (() => void) | undefined;

  constructor(
    private readonly applyDuePayment: Pick<ApplyDuePaymentUseCase, 'execute'>,
    private readonly config: WorkerConfig,
    private readonly log: WorkerLog,
  ) {}

  /** The first sweep is at once: what was due while the app was down is answered as soon as it is back (RNF-02). */
  start(): void {
    if (this.#running !== undefined) {
      throw new Error('The worker was already started');
    }
    this.#running = this.#loop();
  }

  /** Stops sweeping and waits for the sweep that is running, so that no transaction is cut in the middle. */
  async stop(): Promise<void> {
    this.#stopped = true;
    this.#wake?.();
    await this.#running;
  }

  async #loop(): Promise<void> {
    while (!this.#stopped) {
      await this.#sweep();
      if (!this.#stopped) {
        // Asked to stop during the sweep: there is no pause to wait for.
        await this.#pause();
      }
    }
  }

  #pause(): Promise<void> {
    return new Promise((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        this.#wake = undefined;
        resolve();
      };
      const timer = setTimeout(done, this.config.intervalMs);
      this.#wake = done;
    });
  }

  /** Until there is nothing due, apart from what failed in this very sweep: that waits for the next one (A12). */
  async #sweep(): Promise<void> {
    const taken = new Set<string>();
    while (!this.#stopped) {
      const before = taken.size;
      try {
        const output = await this.applyDuePayment.execute({ taken });
        if (output.result === 'nothing-to-do') {
          return;
        }
        if (output.result === 'applied') {
          this.log.info({ ticketId: output.ticketId, status: output.status }, 'payment applied');
        } else {
          this.log.info({ ticketId: output.ticketId }, 'payment ignored');
        }
      } catch (error) {
        if (!(error instanceof Error)) {
          throw error;
        }
        this.log.error({ err: error }, 'payment not applied');
        if (taken.size === before) {
          // It failed before taking any charge (the database is out, say): there is nothing to skip, and trying
          // again at once would only spin.
          return;
        }
      }
    }
  }
}

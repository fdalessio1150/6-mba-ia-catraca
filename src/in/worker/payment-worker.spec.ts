import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ApplyDuePaymentInput, ApplyDuePaymentOutput } from '@/app/sales/apply-due-payment.dto.js';
import { PaymentWorker } from '@/in/worker/payment-worker.js';

type Step = ApplyDuePaymentOutput | Error;

/** Answers each call with the next step of the script, then with "nothing to do". An error is thrown after taking `taking`. */
class ScriptedApplyDuePayment {
  readonly calls: ReadonlySet<string>[] = [];
  readonly #steps: Step[];
  /** Resolves a call that waits for `release`, as a sweep that takes time. */
  #gate: Promise<void> = Promise.resolve();

  constructor(steps: readonly Step[], private readonly takingOnFailure?: string) {
    this.#steps = [...steps];
  }

  hold(): () => void {
    let release = (): void => {};
    this.#gate = new Promise((resolve) => (release = resolve));
    return release;
  }

  async execute({ taken }: ApplyDuePaymentInput): Promise<ApplyDuePaymentOutput> {
    this.calls.push(new Set(taken));
    await this.#gate;
    const step = this.#steps.shift() ?? { result: 'nothing-to-do' };
    if (step instanceof Error) {
      if (this.takingOnFailure !== undefined) {
        taken.add(this.takingOnFailure);
      }
      throw step;
    }
    return step;
  }
}

function setup(steps: readonly Step[], takingOnFailure?: string) {
  const applyDue = new ScriptedApplyDuePayment(steps, takingOnFailure);
  const info = vi.fn();
  const error = vi.fn();
  const worker = new PaymentWorker(applyDue, { intervalMs: 500 }, { info, error });
  return { worker, applyDue, info, error };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a varredura', () => {
  test('começa assim que o worker sobe, e aplica até não sobrar nenhuma (M23)', async () => {
    const { worker, applyDue, info } = setup([
      { result: 'applied', ticketId: 'tkt_1', status: 'confirmed' },
      { result: 'applied', ticketId: 'tkt_2', status: 'declined' },
    ]);

    worker.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(applyDue.calls).toHaveLength(3);
    expect(info).toHaveBeenCalledWith({ ticketId: 'tkt_1', status: 'confirmed' }, 'payment applied');
    expect(info).toHaveBeenCalledWith({ ticketId: 'tkt_2', status: 'declined' }, 'payment applied');
    await worker.stop();
  });

  test('a resposta que chegou depois de o ingresso sair de pending vai ao log como ignorada (M21)', async () => {
    const { worker, info } = setup([{ result: 'ignored', ticketId: 'tkt_1' }]);

    worker.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(info).toHaveBeenCalledWith({ ticketId: 'tkt_1' }, 'payment ignored');
    await worker.stop();
  });

  test('repete a cada intervalo, e cada varredura começa sem nada anotado', async () => {
    const { worker, applyDue } = setup([]);

    worker.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(applyDue.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(499);
    expect(applyDue.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(applyDue.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(500);
    expect(applyDue.calls).toHaveLength(3);
    expect(applyDue.calls.every((taken) => taken.size === 0)).toBe(true);
    await worker.stop();
  });
});

describe('falha ao aplicar (M22)', () => {
  test('vai ao log como erro, e as outras cobranças seguem na mesma varredura', async () => {
    const failure = new Error('lock timeout');
    const { worker, applyDue, info, error } = setup(
      [failure, { result: 'applied', ticketId: 'tkt_2', status: 'confirmed' }],
      'tkt_1',
    );

    worker.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(error).toHaveBeenCalledWith({ err: failure }, 'payment not applied');
    expect(info).toHaveBeenCalledWith({ ticketId: 'tkt_2', status: 'confirmed' }, 'payment applied');
    // The failed ticket stays out of the rest of the sweep, which ends when only it is left.
    expect(applyDue.calls).toHaveLength(3);
    expect(applyDue.calls[1]).toEqual(new Set(['tkt_1']));
    await worker.stop();
  });

  test('a cobrança que falhou volta na varredura seguinte', async () => {
    const { worker, applyDue } = setup([new Error('lock timeout')], 'tkt_1');

    worker.start();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(500);

    expect(applyDue.calls.map((taken) => taken.size)).toEqual([0, 1, 0]);
    await worker.stop();
  });

  test('falha antes de pegar uma cobrança (banco fora): a varredura acaba, em vez de girar sem parar', async () => {
    const { worker, applyDue, error } = setup([new Error('database down'), new Error('database down')]);

    worker.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(applyDue.calls).toHaveLength(1);
    expect(error).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(applyDue.calls).toHaveLength(2);
    expect(error).toHaveBeenCalledTimes(2);
    await worker.stop();
  });
});

describe('desligar (A12)', () => {
  test('espera a varredura em andamento terminar, e depois dela não varre mais', async () => {
    const { worker, applyDue } = setup([{ result: 'applied', ticketId: 'tkt_1', status: 'confirmed' }]);
    const release = applyDue.hold();
    worker.start();
    await vi.advanceTimersByTimeAsync(0);
    let stopped = false;

    const stopping = worker.stop().then(() => (stopped = true));
    await vi.advanceTimersByTimeAsync(2000);
    expect(stopped).toBe(false);
    release();
    await stopping;

    expect(stopped).toBe(true);
    // The charge in the middle was applied; the one that would come next was not asked for.
    expect(applyDue.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(applyDue.calls).toHaveLength(1);
  });

  test('parado entre duas varreduras, desliga na hora', async () => {
    const { worker, applyDue } = setup([]);
    worker.start();
    await vi.advanceTimersByTimeAsync(0);

    await worker.stop();
    await vi.advanceTimersByTimeAsync(5000);

    expect(applyDue.calls).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('subir duas vezes é erro de montagem', () => {
    const { worker } = setup([]);
    worker.start();

    expect(() => worker.start()).toThrow('already started');
  });
});

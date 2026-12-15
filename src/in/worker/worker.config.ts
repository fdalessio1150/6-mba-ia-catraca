export type WorkerConfig = Readonly<{
  /** Between the end of a sweep and the start of the next. */
  intervalMs: number;
}>;

/** Below this, the worker would ask the database for charges without pause (A8 of the architecture). */
const minimumIntervalMs = 50;

/** The interval of the default mode, shortened by the same factor as the delay of the gateway (A11 of the spec of F04). */
export function workerConfig(intervalMs: number, delayFactor: number): WorkerConfig {
  return { intervalMs: Math.max(minimumIntervalMs, Math.round(intervalMs * delayFactor)) };
}

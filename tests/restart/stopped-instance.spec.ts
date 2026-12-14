import { afterEach, expect, onTestFinished, test } from 'vitest';
import { captureLines, compose } from '../../scripts/lib.mjs';
import { runningStack, webUrl } from '../_shared/stack.js';

const stack = runningStack();

afterEach(async () => {
  await runCompose('up', '-d', '--no-build', '--no-recreate', '--wait', 'app1', 'app2');
});

async function runCompose(...args: string[]): Promise<void> {
  // Without the log level, "run" warns "No services to build".
  expect(await compose(stack, args, ['--log-level', 'error'])).toBe(0);
}

async function addressOf(container: string): Promise<string> {
  const format = '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}';
  const [address] = await captureLines('docker', ['inspect', '--format', format, container]);
  return address ?? '';
}

/** Who answered each of 10 requests in a row, as in "200 app1". */
async function answers(): Promise<string[]> {
  const found: string[] = [];
  for (let request = 0; request < 10; request++) {
    const response = await fetch(`${webUrl()}/health`);
    found.push(`${response.status} ${response.headers.get('x-instance') ?? 'sem X-Instance'}`);
  }
  return found;
}

test('com uma instância parada, a outra responde a todos os pedidos', async () => {
  await runCompose('stop', 'app1');

  expect(await answers()).toEqual(Array.from({ length: 10 }, () => '200 app2'));
});

test('a instância que acabou de voltar atende quando a outra para', async () => {
  await runCompose('stop', 'app1');
  // nginx only takes app1 out after failing to reach it.
  await answers();
  await runCompose('up', '-d', '--no-build', '--no-recreate', '--wait', 'app1');
  await runCompose('stop', 'app2');

  expect(await answers()).toEqual(Array.from({ length: 10 }, () => '200 app1'));
});

test('a instância que volta com outro IP entra no rodízio, sem reiniciar o balanceador', async () => {
  const app1 = `${stack.project}-app1-1`;
  const addressTaker = `${stack.project}-address-taker`;
  const before = await addressOf(app1);

  // Another container takes the address while app1 is stopped, so it cannot come back with the same one.
  await runCompose('stop', 'app1');
  onTestFinished(async () => {
    await captureLines('docker', ['rm', '-f', addressTaker]);
  });
  await runCompose('run', '-d', '--no-deps', '--name', addressTaker, 'migrate', 'sleep', '300');
  await runCompose('start', 'app1');
  expect(await addressOf(app1)).not.toBe(before);

  // nginx resolves the names again every 5 s.
  await expect
    .poll(async () => new Set(await answers()), { timeout: 30_000, interval: 500 })
    .toEqual(new Set(['200 app1', '200 app2']));
});

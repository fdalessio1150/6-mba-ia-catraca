import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from 'vitest';
import { productStack, root, withLock } from '../../scripts/lib.mjs';

const newStack = () => ({ ...productStack(), project: `catraca-lock-${randomUUID()}` });

test('um de cada vez: quem chega depois avisa uma vez, espera e segue', async () => {
  const stack = newStack();
  const events: string[] = [];
  const command = (name: string) =>
    withLock(
      stack,
      async () => {
        events.push(`${name} começou`);
        await sleep(100);
        events.push(`${name} terminou`);
      },
      () => events.push('espera'),
    );

  await Promise.all(['a', 'b', 'c'].map(command));

  const waits = events.filter((event) => event === 'espera');
  const runs = events.filter((event) => event !== 'espera');
  expect(waits).toHaveLength(2);
  expect(runs).toHaveLength(6);
  for (let index = 0; index < runs.length; index += 2) {
    const name = runs[index]?.split(' ')[0];
    expect(runs.slice(index, index + 2)).toEqual([`${name} começou`, `${name} terminou`]);
  }
});

test('ambientes diferentes não esperam um pelo outro', async () => {
  const result = await withLock(newStack(), () =>
    withLock(
      newStack(),
      () => Promise.resolve('dentro'),
      () => {
        throw new Error('waited');
      },
    ),
  );

  expect(result).toBe('dentro');
});

test('o comando que falha repassa o erro e libera o ambiente', async () => {
  const stack = newStack();

  await expect(withLock(stack, () => Promise.reject(new Error('falhou')))).rejects.toThrow('falhou');
  await expect(withLock(stack, () => Promise.resolve('livre'))).resolves.toBe('livre');
});

test('o processo que segurava morre com SIGKILL: quem espera e quem chega depois seguem', async () => {
  const stack = newStack();
  const holder = spawn(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { withLock } from './scripts/lib.mjs';
       await withLock(${JSON.stringify(stack)}, async () => {
         console.log('holding');
         await new Promise((resolve) => setTimeout(resolve, 60_000));
       });`,
    ],
    { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  await once(holder.stdout, 'data');

  let waiting = false;
  const order: string[] = [];
  const command = (name: string) =>
    withLock(
      stack,
      async () => {
        order.push(`${name}+`);
        await sleep(50);
        order.push(`${name}-`);
      },
      () => {
        waiting = true;
      },
    );
  const first = command('a');
  await expect.poll(() => waiting).toBe(true);
  holder.kill('SIGKILL');
  await Promise.all([first, command('b')]);

  expect([
    ['a+', 'a-', 'b+', 'b-'],
    ['b+', 'b-', 'a+', 'a-'],
  ]).toContainEqual(order);
});

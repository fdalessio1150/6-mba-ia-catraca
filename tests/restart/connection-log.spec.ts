import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from 'vitest';
import { readLogs } from '../../scripts/lib.mjs';
import { queryOnce } from '../_shared/database.js';
import { runningStack, webUrl } from '../_shared/stack.js';

const lost = '"msg":"database connection lost"';

async function linesAboutLostConnections(): Promise<string[]> {
  return (await readLogs(runningStack(), ['app'])).split('\n').filter((line) => line.includes(lost));
}

test('o banco derruba a conexão: o log diz o erro, sem os dados da conexão', async () => {
  const before = (await linesAboutLostConnections()).length;
  // Leaves an idle connection in the pool of the app.
  expect((await fetch(`${webUrl()}/health`)).status).toBe(200);

  await queryOnce(
    "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'catraca' and pid <> pg_backend_pid()",
  );
  let lines: string[] = [];
  for (let attempt = 0; attempt < 50 && lines.length === 0; attempt++) {
    await sleep(100);
    lines = (await linesAboutLostConnections()).slice(before);
  }

  expect(lines).not.toEqual([]);
  for (const line of lines) {
    const { err } = JSON.parse(line.slice(line.indexOf('{'))) as { err: object };
    expect(err).toMatchObject({ code: '57P01', message: 'terminating connection due to administrator command' });
    expect(Object.keys(err).sort()).toEqual(['code', 'message', 'stack', 'type']);
  }
  expect((await fetch(`${webUrl()}/health`)).status).toBe(200);
});

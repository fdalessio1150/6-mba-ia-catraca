import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { root } from '../../scripts/lib.mjs';

/** Docker out of reach: an argument that were accepted would start and take down nothing. */
function runScript(script: string, args: string[], swallowedByNpm: Record<string, string> = {}) {
  return spawnSync(process.execPath, [`scripts/${script}.mjs`, ...args], {
    cwd: root,
    env: { ...process.env, DOCKER_HOST: 'unix:///nao/existe', ...swallowedByNpm },
    encoding: 'utf8',
    // Inside the gates, a "gates" that were not refused would wait forever for the lock.
    timeout: 20_000,
  });
}

// The refusal comes before every other check: the message of the Docker never appears.
test.each([
  ['up', ['--wipe-data'], 'npm run up'],
  ['up', ['foo'], 'npm run up'],
  ['gates', ['--foo'], 'npm run gates'],
  ['down', ['--wipe'], 'npm run down -- --wipe-data'],
  ['down', ['--wipe-data', 'extra'], 'npm run down -- --wipe-data'],
  ['down', ['--wipe-data=true'], 'npm run down -- --wipe-data'],
])('%s recusa %j e mostra o uso certo', (script, args, usage) => {
  const { status, stderr } = runScript(script, args);

  expect(status).toBe(1);
  expect(stderr).toContain(`Uso: ${script === 'down' ? 'npm run down' : usage}`);
  expect(stderr).toContain(usage);
  expect(stderr).not.toContain('Docker');
});

// What npm 10 hands over for --wipe, --wipe-data, --no-wipe-data and --wipedata without the "--".
test.each([
  ['up', { npm_config_wipe_data: 'true' }, '--wipe-data'],
  ['gates', { npm_config_wipe_data: 'true' }, '--wipe-data'],
  ['down', { npm_config_wipe: 'true' }, '--wipe'],
  ['down', { npm_config_wipe_data: '' }, '--wipe-data'],
  ['down', { npm_config_wipedata: 'true' }, '--wipedata'],
])('%s recusa a opção que o npm engoliu: %j', (script, swallowed, option) => {
  const { status, stderr } = runScript(script, [], swallowed);

  expect(status).toBe(1);
  expect(stderr).toContain(`"${option}"`);
  expect(stderr).toContain(`Uso: npm run ${script}`);
  expect(stderr).toContain('npm run down -- --wipe-data');
  expect(stderr).not.toContain('Docker');
});

test.each(['up', 'down'])('%s sem argumentos passa da leitura deles', (script) => {
  expect(runScript(script, []).stderr).toContain('Docker não está respondendo');
});

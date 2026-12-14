import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { root } from '../../scripts/lib.mjs';

// Docker out of reach: if the option were accepted, nothing of this checkout would be taken down.
const env = { ...process.env, DOCKER_HOST: 'unix:///nao/existe' };

test('--wipe-data sem o "--" fica no npm: recusa, com o comando certo', () => {
  const down = spawnSync(process.execPath, ['scripts/down.mjs'], {
    cwd: root,
    env: { ...env, npm_config_wipe_data: 'true' },
    encoding: 'utf8',
  });

  expect(down.status).toBe(1);
  expect(down.stderr).toContain('npm run down -- --wipe-data');
  expect(down.stderr).not.toContain('Docker');
});

test('--wipe-data depois do "--" passa da leitura das opções', () => {
  const down = spawnSync(process.execPath, ['scripts/down.mjs', '--wipe-data'], { cwd: root, env, encoding: 'utf8' });

  expect(down.stderr).toContain('Docker não está respondendo');
});

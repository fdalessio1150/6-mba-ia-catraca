import { once } from 'node:events';
import { type AddressInfo, createServer, type Server } from 'node:net';
import { networkInterfaces } from 'node:os';
import { afterEach, describe, expect, test } from 'vitest';
import {
  type Capture,
  checkDocker,
  checkNode,
  checkPort,
  findFailedServices,
  HarnessError,
  productStack,
  projectName,
} from '../../scripts/lib.mjs';

const ok = (stdout: string) => ({ code: 0, stdout: `${stdout}\n`, stderr: '' });
const failed = (stderr: string) => ({ code: 1, stdout: '', stderr: `${stderr}\n` });

describe('projectName', () => {
  test('traz a pasta do checkout e quatro caracteres do hash do caminho', () => {
    expect(projectName('/home/ana/catraca')).toMatch(/^catraca-catraca-[0-9a-f]{4}$/);
  });

  test('é sempre o mesmo para o mesmo caminho', () => {
    expect(projectName('/home/ana/catraca')).toBe(projectName('/home/ana/catraca'));
  });

  test('separa dois checkouts com a mesma pasta', () => {
    expect(projectName('/home/ana/catraca')).not.toBe(projectName('/tmp/x/catraca'));
  });

  test.each([
    ['maiúscula, espaço e ponto', '/home/ana/Minha Catraca v1.2', /^catraca-minha-catraca-v1-2-[0-9a-f]{4}$/],
    ['acento e sublinhado', '/home/ana/edição_final', /^catraca-edi--o-final-[0-9a-f]{4}$/],
  ])('troca o que o compose não aceita: %s', (_case, directory, expected) => {
    expect(projectName(directory)).toMatch(expected);
  });
});

describe('checkNode', () => {
  test.each(['22.13.0', '22.24.0', '24.1.0'])('aceita o %s', (version) => {
    expect(() => checkNode(version)).not.toThrow();
  });

  test.each(['22.12.0', '22.11.0', '20.19.5', '9.11.2'])('recusa o %s, com a versão exigida e a encontrada', (version) => {
    expect(() => checkNode(version)).toThrow(HarnessError);
    expect(() => checkNode(version)).toThrow(/22\.13 ou mais novo/);
    expect(() => checkNode(version)).toThrow(version);
  });
});

describe('checkDocker', () => {
  const docker =
    (info: ReturnType<typeof ok>, compose = ok('2.20.0')): Capture =>
    async (_command, args) =>
      args[0] === 'info' ? info : compose;

  test.each(['2.20.0', 'v2.20.3', '2.39.1-desktop.1', '5.0.1'])('aceita o Compose %s', async (version) => {
    await expect(checkDocker(docker(ok('29.1.3'), ok(version)))).resolves.toBeUndefined();
  });

  test('Docker parado ou sem permissão: diz o que fazer e o erro do Docker', async () => {
    const check = checkDocker(docker(failed('permission denied while trying to connect')));

    await expect(check).rejects.toThrow(HarnessError);
    await expect(check).rejects.toThrow(/Docker não está respondendo.*Inicie o Docker/s);
    await expect(check).rejects.toThrow('permission denied');
  });

  test('versão do servidor vazia, sem código de erro, também é Docker parado', async () => {
    await expect(checkDocker(docker(ok('')))).rejects.toThrow('Docker não está respondendo');
  });

  test('Docker não instalado: a mesma mensagem', async () => {
    const missing: Capture = async () => {
      throw Object.assign(new Error('spawn docker ENOENT'), { code: 'ENOENT' });
    };

    await expect(checkDocker(missing)).rejects.toThrow(HarnessError);
    await expect(checkDocker(missing)).rejects.toThrow('Docker não está respondendo');
  });

  test.each(['2.19.1', 'v2.3.0', '1.29.2'])('recusa o Compose %s, com a versão exigida', async (version) => {
    const check = checkDocker(docker(ok('29.1.3'), ok(version)));

    await expect(check).rejects.toThrow(HarnessError);
    await expect(check).rejects.toThrow(/Compose 2\.20 ou mais novo/);
  });

  test('Compose ausente: a versão exigida', async () => {
    const check = checkDocker(docker(ok('29.1.3'), failed("docker: 'compose' is not a docker command.")));

    await expect(check).rejects.toThrow(/Compose 2\.20 ou mais novo/);
  });
});

describe('checkPort', () => {
  const servers: Server[] = [];
  const hasIpv6 = Object.values(networkInterfaces()).some((addresses) =>
    addresses?.some(({ address }) => address === '::1'),
  );

  async function listen(host: string): Promise<string> {
    const server = createServer();
    servers.push(server);
    await once(server.listen(0, host), 'listening');
    return String((server.address() as AddressInfo).port);
  }

  const on = (port: string) => ({ ...productStack(), port });
  const noApp: Capture = async () => failed('service "app" is not running');
  /** The app of this project, published on that address. */
  const appOn =
    (address: string): Capture =>
    async (_command, args) =>
      args.slice(-3).join(' ') === 'port app 3000' ? ok(address) : failed('no such service');

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => once(server.close(), 'close')));
  });

  test('aceita uma porta livre', async () => {
    const port = await listen('127.0.0.1');
    await Promise.all(servers.splice(0).map((server) => once(server.close(), 'close')));

    await expect(checkPort(on(port), noApp)).resolves.toBeUndefined();
  });

  const occupied = async (host: string) => {
    const port = await listen(host);
    const check = checkPort(on(port), noApp);

    await expect(check).rejects.toThrow(HarnessError);
    await expect(check).rejects.toThrow(`A porta ${port} `);
    await expect(check).rejects.toThrow('CATRACA_PORT');
  };

  test('ocupada por outro programa em 127.0.0.1: cita a porta e a CATRACA_PORT', () => occupied('127.0.0.1'));

  test.skipIf(!hasIpv6)('ocupada por outro programa só em ::1: a mesma mensagem', () => occupied('::1'));

  test('ocupada pelo app deste projeto conta como livre', async () => {
    const port = await listen('127.0.0.1');

    await expect(checkPort(on(port), appOn(`127.0.0.1:${port}`))).resolves.toBeUndefined();
  });

  test('app deste projeto em outra porta não libera a ocupada', async () => {
    const port = await listen('127.0.0.1');

    await expect(checkPort(on(port), appOn('127.0.0.1:1'))).rejects.toThrow(`A porta ${port} `);
  });

  test.each(['abc', '0', '65536', '80.5', '1e3'])('recusa CATRACA_PORT=%s', async (port) => {
    const check = checkPort(on(port), noApp);

    await expect(check).rejects.toThrow(HarnessError);
    await expect(check).rejects.toThrow(`CATRACA_PORT inválida: "${port}"`);
  });
});

describe('findFailedServices', () => {
  // The output of "docker ps", newest container first.
  const containers = (...lines: string[]): Capture => async () => ok(lines.join('\n'));
  const find = (execute: Capture) => findFailedServices(productStack(), ['app', 'db'], execute);

  test('traz o que parou, o que não ficou saudável e o que ainda iniciava', async () => {
    await expect(find(containers('db\tUp 31 seconds (unhealthy)', 'app\tExited (1) 2 seconds ago'))).resolves.toEqual([
      { service: 'app', status: 'Exited (1) 2 seconds ago' },
      { service: 'db', status: 'Up 31 seconds (unhealthy)' },
    ]);
    await expect(find(containers('app\tUp 1 second (health: starting)'))).resolves.toHaveLength(1);
  });

  test('não traz o saudável, o que não tem healthcheck nem o serviço de outro passo', async () => {
    const execute = containers('migrate\tExited (1) 2 seconds ago', 'db\tUp 5 seconds', 'app\tUp 5 seconds (healthy)');

    await expect(find(execute)).resolves.toEqual([]);
  });

  test('nenhum container criado: nada a mostrar', async () => {
    await expect(find(containers())).resolves.toEqual([]);
  });
});

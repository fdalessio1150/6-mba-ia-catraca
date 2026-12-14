// Comum a up, compose e aos outros comandos do harness. Só módulos do Node: roda sem "npm ci".
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { realpathSync, rmSync, statSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { basename } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

/** Erro esperado: quem roda o comando vê só a mensagem, sem a pilha. */
export class HarnessError extends Error {}

/** Outro programa pegou a porta do host entre a escolha e a subida. */
export class PortTakenError extends HarnessError {}

// O mínimo das ferramentas dos gates, e o primeiro Compose com --wait e --wait-timeout no "up".
const minimumNode = '22.13';
const minimumCompose = '2.20';

export const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));

/**
 * O nome da pasta deixa o projeto legível; o hash do caminho separa dois checkouts com a mesma
 * pasta, que senão dividiriam containers e volume.
 */
export function projectName(directory) {
  const folder = basename(directory)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');
  const hash = createHash('sha256').update(directory).digest('hex').slice(0, 4);
  return `catraca-${folder}-${hash}`;
}

/** O ambiente do produto deste checkout. */
export function productStack() {
  const project = projectName(root);
  return {
    project,
    files: ['compose.yaml'],
    bind: process.env.CATRACA_BIND || '127.0.0.1',
    port: process.env.CATRACA_PORT || '8081',
    image: project,
  };
}

/**
 * O ambiente dos gates deste checkout, separado do produto: containers, rede e volume próprios. As
 * portas só importam para subir.
 */
export function gatesStack({ port = '0', dbPort = '0' } = {}) {
  const project = `${projectName(root)}-gates`;
  return {
    project,
    files: ['compose.yaml', 'compose.gates.yaml'],
    bind: '127.0.0.1',
    port,
    dbPort,
    image: project,
  };
}

/**
 * Os argumentos do comando. Um que ele não conhece, ou uma opção de apagar que o npm engoliu por falta
 * do "--", para tudo: ignorada em silêncio, ela faria o comando dar certo sem fazer o pedido. Outra
 * opção engolida passa: o npm a mistura com a configuração dele, e não dá para distinguir.
 */
export function readArguments(usage, accepted = []) {
  const args = process.argv.slice(2);
  const unknown = args.filter((arg) => !accepted.includes(arg));
  if (unknown.length > 0) {
    throw new HarnessError(`Nada foi feito: este comando não aceita "${unknown.join(' ')}".\nUso: ${usage}`);
  }
  const swallowed = Object.keys(process.env).find((name) => /^npm_config_wipe/i.test(name));
  if (swallowed !== undefined) {
    const option = swallowed.replace(/^npm_config_/i, '--').replaceAll('_', '-');
    throw new HarnessError(`Nada foi feito: o npm ficou com a opção "${option}" e não a repassou.\nUso: ${usage}`);
  }
  return args;
}

/** "v2.20.3-desktop.1" também serve: só a versão principal e a secundária contam. */
function isAtLeast(version, minimum) {
  const [major, minor] = minimum.split('.').map(Number);
  const [, foundMajor, foundMinor] = /^v?(\d+)\.(\d+)/.exec(version) ?? [];
  return Number(foundMajor) > major || (Number(foundMajor) === major && Number(foundMinor) >= minor);
}

export function checkNode(version = process.versions.node) {
  if (!isAtLeast(version, minimumNode)) {
    throw new HarnessError(
      `É preciso o Node.js ${minimumNode} ou mais novo; este é o ${version}. Instale a versão LTS atual: https://nodejs.org`,
    );
  }
}

/** `execute` é trocado nos testes, para não depender do Docker da máquina. */
export async function checkDocker(execute = capture) {
  // Sem o comando "docker", o processo nem inicia; para quem roda, é o mesmo problema.
  const server = await execute('docker', ['info', '--format', '{{.ServerVersion}}']).catch((error) => ({
    code: 1,
    stdout: '',
    stderr: error.message,
  }));
  if (server.code !== 0 || server.stdout.trim() === '') {
    throw new HarnessError(
      [
        'O Docker não está respondendo. Inicie o Docker (o Docker Desktop ou o serviço "docker"), confira se o seu',
        'usuário tem acesso a ele com "docker info" e rode o comando de novo.',
        server.stderr.trim(),
      ]
        .join('\n')
        .trim(),
    );
  }

  const composePlugin = await execute('docker', ['compose', 'version', '--short']);
  const version = composePlugin.stdout.trim();
  if (composePlugin.code !== 0 || !isAtLeast(version, minimumCompose)) {
    const found = composePlugin.code === 0 ? `este é o ${version}` : 'o comando "docker compose" não funcionou';
    throw new HarnessError(
      `É preciso o Docker Compose ${minimumCompose} ou mais novo; ${found}. Atualize o Docker: https://docs.docker.com/compose/install`,
    );
  }
}

/** Confere a porta do produto antes de iniciar qualquer container. */
export async function checkPort(stack, execute = capture) {
  const port = Number(stack.port);
  if (!/^\d+$/.test(stack.port) || port < 1 || port > 65_535) {
    throw new HarnessError(`CATRACA_PORT inválida: "${stack.port}". Use um número de 1 a 65535.`);
  }

  // Por conexão, e não abrindo a porta: no macOS, abrir dá certo mesmo com outro programa escutando
  // só em um dos endereços.
  const answers = await Promise.all(['127.0.0.1', '::1'].map((host) => acceptsConnection(host, port)));
  if (!answers.includes(true)) {
    return;
  }
  // Com o produto já no ar, quem responde é o app deste projeto, e a subida segue.
  const app = await execute('docker', composeArgs(stack, ['port', 'app', '3000']), composeEnv(stack));
  if (app.code === 0 && app.stdout.trim().endsWith(`:${port}`)) {
    return;
  }
  throw new HarnessError(
    `A porta ${port} está ocupada por outro programa. Libere a porta ou escolha outra: CATRACA_PORT=<porta> npm run up`,
  );
}

async function acceptsConnection(host, port) {
  const socket = connect({ host, port });
  try {
    await once(socket, 'connect', { signal: AbortSignal.timeout(2_000) });
    return true;
  } catch {
    return false;
  } finally {
    socket.destroy();
  }
}

/**
 * Roda o comando com o ambiente só para ele. Outro comando do mesmo ambiente espera este terminar, em
 * vez de disputar os mesmos containers. A trava é um socket, que o sistema fecha se o dono morrer:
 * um arquivo com o número do processo ficaria preso.
 */
export async function withLock(stack, command, onWait = announceWait) {
  const lock = await acquireLock(stack, onWait);
  try {
    return await command();
  } finally {
    await lock.release();
  }
}

function announceWait() {
  console.log('\nEsperando outro comando deste checkout terminar (up, down ou gates). Ctrl+C desiste.');
}

async function acquireLock(stack, onWait) {
  // Em /tmp, e não no TMPDIR, que pode mudar de um terminal para o outro. O hash, porque o caminho de
  // um socket tem limite de cerca de 100 caracteres.
  const file = `/tmp/catraca-${createHash('sha256').update(stack.project).digest('hex').slice(0, 16)}.lock`;
  let announced = false;
  let refused;
  for (;;) {
    const lock = await listenOn(file);
    if (lock !== undefined) {
      return lock;
    }
    const found = fileIdentity(file);
    const owner = await connectToOwner(file);
    if (owner !== undefined) {
      if (!announced) {
        announced = true;
        onWait();
      }
      // A conexão cai quando o dono termina ou morre.
      await new Promise((resolve) => {
        owner.on('close', resolve);
        owner.resume();
      });
    } else if (found !== undefined && found === refused) {
      // Recusou duas vezes: o dono morreu. Confere de novo, porque outro pode já ter posto o dele.
      if (fileIdentity(file) === found) {
        rmSync(file, { force: true });
      }
    } else {
      // Recusar uma vez só pode ser o dono entre criar o socket e escutar nele.
      refused = found;
      await sleep(200);
    }
  }
}

/** A trava, ou undefined se o arquivo já existe. */
async function listenOn(file) {
  const waiting = new Set();
  const server = createServer((socket) => {
    waiting.add(socket);
    socket.on('error', () => {});
    socket.on('close', () => waiting.delete(socket));
    socket.resume();
  });
  try {
    await once(server.listen(file), 'listening');
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      return undefined;
    }
    throw error;
  }
  return {
    async release() {
      const closed = once(server, 'close');
      server.close();
      for (const socket of waiting) {
        socket.destroy();
      }
      await closed;
    },
  };
}

/** A conexão com quem segura a trava, ou undefined se ninguém escuta. */
async function connectToOwner(file) {
  const socket = connect(file);
  try {
    await once(socket, 'connect');
  } catch (error) {
    if (['ECONNREFUSED', 'ECONNRESET', 'ENOENT'].includes(error.code)) {
      return undefined;
    }
    throw error;
  }
  socket.on('error', () => {});
  return socket;
}

function fileIdentity(file) {
  const found = statSync(file, { throwIfNoEntry: false });
  return found && `${found.ino} ${found.mtimeMs}`;
}

/** Portas livres agora em 127.0.0.1, diferentes entre si. */
export async function findFreePorts(count) {
  // Todas abertas ao mesmo tempo, para o sistema não devolver a mesma duas vezes.
  const servers = Array.from({ length: count }, () => createServer());
  await Promise.all(servers.map((server) => once(server.listen(0, '127.0.0.1'), 'listening')));
  const ports = servers.map((server) => String(server.address().port));
  await Promise.all(servers.map((server) => once(server.close(), 'close')));
  return ports;
}

/** Roda um comando guardando a saída, e devolve o código de saída, a saída e os erros. */
export function capture(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

/** Roda um comando que não deveria falhar e devolve as linhas da saída. */
export async function captureLines(command, args) {
  const { code, stdout, stderr } = await capture(command, args);
  if (code !== 0) {
    throw new HarnessError(`Falhou: ${command} ${args.join(' ')}\n${stderr.trim()}`);
  }
  return stdout.split('\n').filter((line) => line !== '');
}

/** Roda um comando com a saída na tela e devolve o código de saída. */
export function run(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: 'inherit' });
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
}

function composeArgs(stack, args) {
  return ['compose', '-p', stack.project, ...stack.files.flatMap((file) => ['-f', file]), ...args];
}

function composeEnv(stack) {
  return {
    ...process.env,
    CATRACA_IMAGE: stack.image,
    CATRACA_BIND: stack.bind,
    CATRACA_PORT: stack.port,
    CATRACA_GATES_DB_PORT: stack.dbPort,
  };
}

/** `dockerOptions` são as opções do próprio "docker", que vêm antes do "compose". */
export function compose(stack, args, dockerOptions = []) {
  return run('docker', [...dockerOptions, ...composeArgs(stack, args)], composeEnv(stack));
}

/** O log dos containers do projeto, inclusive os que já pararam. `options` escolhe serviço e tamanho. */
export async function readLogs(stack, options = []) {
  const args = composeArgs(stack, ['logs', '--no-color', '--timestamps', ...options]);
  const { stdout, stderr } = await capture('docker', args, composeEnv(stack));
  return `${stdout}${stderr}`;
}

/**
 * Dos serviços pedidos, os que não estão de pé, com o estado que o Docker mostra. `execute` é
 * trocado nos testes.
 */
export async function findFailedServices(stack, services, execute = capture) {
  const format = '{{.Label "com.docker.compose.service"}}\t{{.Status}}';
  const { stdout } = await execute('docker', ['ps', '-a', '--filter', ofProject(stack), '--format', format]);
  return stdout
    .split('\n')
    .map((line) => line.split('\t'))
    .filter(([service, status]) => services.includes(service) && !isUp(status))
    .map(([service, status]) => ({ service, status }))
    .sort((a, b) => a.service.localeCompare(b.service));
}

/** Como em "Up 5 seconds (healthy)"; sem healthcheck, o Docker não põe nada entre parênteses. */
function isUp(status) {
  return status.startsWith('Up') && !/unhealthy|health: starting/.test(status);
}

async function showLogEnd(stack, { service, status }) {
  const log = await readLogs(stack, ['--tail', '40', service]);
  console.error(`\n── ${service}: ${status} ──\n${log.trimEnd()}`);
}

async function step(stack, description, args, dockerOptions) {
  console.log(`\n▸ ${description}`);
  if ((await compose(stack, args, dockerOptions)) === 0) {
    return;
  }
  if (await isPortTaken(stack)) {
    throw new PortTakenError(`Falhou: ${description}. Outro programa ocupou a porta.`);
  }
  throw new HarnessError(`Falhou: ${description}.`);
}

/** O Docker guarda no container o erro que o impediu de iniciar. */
async function isPortTaken(stack) {
  const containers = await captureLines('docker', ['ps', '-aq', '--filter', ofProject(stack)]);
  if (containers.length === 0) {
    return false;
  }
  const errors = await captureLines('docker', ['inspect', '--format', '{{.State.Error}}', ...containers]);
  return errors.some((error) => /port is already allocated|address already in use/i.test(error));
}

function ofProject(stack) {
  return `label=com.docker.compose.project=${stack.project}`;
}

/** Sobe os serviços e espera ficarem saudáveis; o que falhar aparece com o fim do log. */
async function startServices(stack, description, { services, timeout }) {
  try {
    await step(stack, description, ['up', '-d', '--no-build', '--wait', '--wait-timeout', timeout, ...services]);
  } catch (error) {
    for (const failed of await findFailedServices(stack, services)) {
      await showLogEnd(stack, failed);
    }
    throw error;
  }
}

/** A ordem é a garantia: banco, migração, app. */
export async function startStack(stack) {
  await step(stack, 'Imagem do app', ['build', 'app']);
  await startServices(stack, 'Banco', { services: ['db'], timeout: '90' });
  // Sem o nível de log, o "run" avisa "No services to build", e nenhuma opção dele desliga o aviso.
  await step(stack, 'Migração e dados iniciais', ['run', '--rm', 'migrate'], ['--log-level', 'error']);
  await startServices(stack, 'App', { services: ['app'], timeout: '60' });
  await waitForHealth(stack);
}

/**
 * Derruba containers e rede do projeto e, com `wipeData`, também os volumes. Devolve o que existia
 * antes, para quem chama dizer o que fez.
 */
export async function stopStack(stack, { wipeData = false } = {}) {
  const containers = await captureLines('docker', ['ps', '-aq', '--filter', ofProject(stack)]);
  const networks = await captureLines('docker', ['network', 'ls', '-q', '--filter', ofProject(stack)]);
  const volumes = wipeData ? await captureLines('docker', ['volume', 'ls', '-q', '--filter', ofProject(stack)]) : [];
  const found = { running: containers.length > 0 || networks.length > 0, data: volumes.length > 0 };
  if (!found.running && !found.data) {
    return found;
  }

  // O "down" ignora o container de um "run" do migrate (serviço em profile), e a rede ficaria presa
  // a ele. Só os de "run" são removidos à força: os outros recebem SIGTERM e encerram sem queda.
  const oneOff = await captureLines('docker', ['ps', '-aq', '--filter', ofProject(stack), '--filter', 'label=com.docker.compose.oneoff=True']);
  if (oneOff.length > 0) {
    await captureLines('docker', ['rm', '-f', ...oneOff]);
  }
  await step(stack, `Derrubando ${stack.project}`, ['down', '--remove-orphans', ...(wipeData ? ['--volumes'] : [])]);
  return found;
}

/**
 * Apaga a imagem do projeto e diz se ela existia. Pelo nome, porque o "down --rmi" só apaga imagem
 * sem nome próprio ou todas, inclusive a do PostgreSQL.
 */
export async function removeImage(stack) {
  const images = await captureLines('docker', ['image', 'ls', '-q', stack.image]);
  if (images.length === 0) {
    return false;
  }
  await captureLines('docker', ['image', 'rm', stack.image]);
  return true;
}

/** O healthcheck roda dentro do container; falta conferir a porta publicada no host. */
async function waitForHealth(stack) {
  // O endereço publicado: "localhost" pode resolver primeiro para ::1.
  const host = stack.bind === '0.0.0.0' ? '127.0.0.1' : stack.bind;
  const url = `http://${host}:${stack.port}/health`;
  const deadline = Date.now() + 30_000;
  let last = '';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) {
        return;
      }
      last = `respondeu ${response.status}`;
    } catch (error) {
      last = error.cause?.code ?? error.message;
    }
    await sleep(500);
  }
  await showLogEnd(stack, { service: 'app', status: 'sem resposta saudável' });
  throw new HarnessError(`O ambiente subiu, mas ${url} não ficou saudável em 30 s (${last}).`);
}

/** Roda o comando e sai com o código dele; erro esperado vira mensagem e código 1. */
export async function main(command) {
  try {
    process.exitCode = (await command()) ?? 0;
  } catch (error) {
    console.error(error instanceof HarnessError ? `\n${error.message}` : error);
    process.exitCode = 1;
  }
}

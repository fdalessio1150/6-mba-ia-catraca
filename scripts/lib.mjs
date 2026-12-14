// Comum a up, compose e aos outros comandos do harness. Só módulos do Node: roda sem "npm ci".
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

/** Erro esperado: quem roda o comando vê só a mensagem, sem a pilha. */
export class HarnessError extends Error {}

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));

/**
 * O nome da pasta deixa o projeto legível; o hash do caminho separa dois checkouts com a mesma
 * pasta, que senão dividiriam containers e volume.
 */
function projectName(directory) {
  const folder = basename(directory)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');
  return `catraca-${folder}-${shortHash(directory)}`;
}

function shortHash(content) {
  return createHash('sha256').update(content).digest('hex').slice(0, 4);
}

/** O ambiente do produto deste checkout. */
export function productStack() {
  const project = projectName(root);
  return {
    project,
    port: process.env.CATRACA_PORT || '8081',
    image: project,
  };
}

/** O ambiente dos gates deste checkout, separado do produto: containers, rede e volume próprios. */
export function gatesStack() {
  const project = `${projectName(root)}-gates`;
  return { project, port: '0', image: project };
}

/** Roda um comando guardando a saída, e devolve o código de saída, a saída e os erros. */
export function capture(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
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

export function compose(stack, args) {
  return run('docker', ['compose', '-p', stack.project, '-f', 'compose.yaml', ...args], {
    ...process.env,
    CATRACA_IMAGE: stack.image,
    CATRACA_PORT: stack.port,
    CATRACA_NGINX_HASH: shortHash(readFileSync(join(root, 'nginx/catraca.conf'))),
  });
}

async function step(stack, description, args) {
  console.log(`\n▸ ${description}`);
  const code = await compose(stack, args);
  if (code !== 0) {
    throw new HarnessError(`Falhou: ${description}.`);
  }
}

/** A ordem é a garantia: banco, migração, app, balanceador. */
export async function startStack(stack) {
  await step(stack, 'Imagem do app', ['build', 'app1']);
  await step(stack, 'Banco', ['up', '-d', '--no-build', '--wait', '--wait-timeout', '90', 'db']);
  await step(stack, 'Migração e dados iniciais', ['run', '--rm', 'migrate']);
  await step(stack, 'App (duas instâncias)', ['up', '-d', '--no-build', '--wait', '--wait-timeout', '60', 'app1', 'app2']);
  await step(stack, 'Balanceador', ['up', '-d', '--no-build', '--wait', '--wait-timeout', '30', 'lb']);
  await waitForHealth(stack);
}

/**
 * Derruba containers e rede do projeto e, com `wipeData`, também os volumes. Devolve o que existia
 * antes, para quem chama dizer o que fez.
 */
export async function stopStack(stack, { wipeData = false } = {}) {
  const ofProject = `label=com.docker.compose.project=${stack.project}`;
  const containers = await captureLines('docker', ['ps', '-aq', '--filter', ofProject]);
  const networks = await captureLines('docker', ['network', 'ls', '-q', '--filter', ofProject]);
  const volumes = wipeData ? await captureLines('docker', ['volume', 'ls', '-q', '--filter', ofProject]) : [];
  const found = { running: containers.length > 0 || networks.length > 0, data: volumes.length > 0 };
  if (!found.running && !found.data) {
    return found;
  }

  // O "down" ignora o container de um "run" do migrate (serviço em profile), e a rede ficaria presa
  // a ele. Só os de "run" são removidos à força: os outros recebem SIGTERM e encerram sem queda.
  const oneOff = await captureLines('docker', ['ps', '-aq', '--filter', ofProject, '--filter', 'label=com.docker.compose.oneoff=True']);
  if (oneOff.length > 0) {
    await captureLines('docker', ['rm', '-f', ...oneOff]);
  }
  await step(stack, `Derrubando ${stack.project}`, ['down', '--remove-orphans', ...(wipeData ? ['--volumes'] : [])]);
  return found;
}

/** O nginx leva um instante para resolver os nomes das instâncias depois de subir. */
async function waitForHealth(stack) {
  // O endereço publicado: "localhost" pode resolver primeiro para ::1.
  const host = process.env.CATRACA_BIND && process.env.CATRACA_BIND !== '0.0.0.0' ? process.env.CATRACA_BIND : '127.0.0.1';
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
  throw new HarnessError(`O produto subiu, mas ${url} não ficou saudável em 30 s (${last}).`);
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

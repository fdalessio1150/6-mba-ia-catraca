// O "npm run gates": roda o gates-run.mjs e, se for interrompido, derruba o que ele subiu antes de
// sair com 130.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { gatesStack, main, readArguments, root, withLock } from './lib.mjs';

/**
 * Num grupo de processos próprio, o Ctrl+C do terminal não chega ao script, e um sinal para o grupo
 * alcança também os netos, como o "docker compose" que os testes chamam.
 */
function startGroup(script) {
  return spawn(process.execPath, [join(root, 'scripts', script)], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: true,
  });
}

/** O código de saída, ou null se um sinal encerrou o script. */
async function exitCode(group) {
  const [code] = await once(group, 'exit');
  return code;
}

/** Devolve false quando não sobra nenhum processo no grupo. O sinal 0 só pergunta. */
function signalGroup(group, signal) {
  try {
    return process.kill(-group.pid, signal);
  } catch {
    return false;
  }
}

/**
 * Espera o grupo inteiro: um "docker compose" ainda rodando criaria containers depois do "down". O
 * prazo existe porque, interrompido enquanto cria containers, ele às vezes trava em vez de encerrar.
 */
async function endGroup(group) {
  const deadline = Date.now() + 10_000;
  let alive = signalGroup(group, 'SIGTERM');
  while (alive && Date.now() < deadline) {
    await sleep(100);
    alive = signalGroup(group, 0);
  }
  if (alive) {
    signalGroup(group, 'SIGKILL');
  }
}

/**
 * Vira null no primeiro sinal; os seguintes são ignorados, para nada interromper a limpeza. O
 * SIGHUP é o terminal fechado, que também não chega ao outro grupo.
 */
function interruption() {
  return new Promise((resolve) => {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      process.on(signal, () => resolve(null));
    }
  });
}

/** Antes daqui, enquanto espera outros gates, o Ctrl+C só encerra este: nada dele está no ar. */
async function runGates() {
  const interrupted = interruption();
  const gates = startGroup('gates-run.mjs');
  const code = await Promise.race([exitCode(gates), interrupted]);
  if (code !== null) {
    return code;
  }

  console.log('\nGates interrompidos. Derrubando o ambiente deles; espere terminar.');
  await endGroup(gates);
  if ((await exitCode(startGroup('gates-down.mjs'))) !== 0) {
    console.error('\nO ambiente dos gates pode ter ficado no ar. Derrube com "npm run down".');
  }
  return 130;
}

await main(() => {
  readArguments('npm run gates, sem opções. Para apagar os dados: npm run down -- --wipe-data');
  return withLock(gatesStack(), runGates);
});

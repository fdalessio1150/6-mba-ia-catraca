// Os gates do projeto: verificadores e, contra um ambiente próprio, os testes. Sai com 0 só se tudo
// passa, e derruba o ambiente passando ou falhando. Roda pelo gates.mjs, que cuida da interrupção.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  capture,
  captureLines,
  checkDocker,
  checkNode,
  findFreePorts,
  gatesStack,
  HarnessError,
  main,
  PortTakenError,
  readLogs,
  root,
  run,
  startStack,
  stopStack,
} from './lib.mjs';

const startAttempts = 3;

const checks = [
  { name: 'arquivos ignorados', execute: findIgnoredFiles },
  { name: 'tsc', execute: () => npmScript('typecheck') },
  { name: 'ESLint', execute: () => npmScript('lint') },
  { name: 'dependency-cruiser', execute: () => npmScript('depcruise') },
  { name: 'knip', execute: () => npmScript('knip') },
];

/** Devolve a saída de um script do package.json que falhou, ou nada se ele passou. */
async function npmScript(name) {
  const { code, stdout, stderr } = await capture('npm', ['run', '-s', name]);
  return code === 0 ? undefined : `${stdout}${stderr}`.trim() || `saiu com ${code}`;
}

/**
 * Um arquivo ignorado pelo git funciona no checkout de quem o criou e some no clone limpo. Os
 * modelos do .gitignore ignoram nomes comuns, como "out", "log" e "bin".
 */
async function findIgnoredFiles() {
  const ignored = await captureLines('git', [
    ...['ls-files', '--others', '--ignored', '--exclude-standard', '--'],
    ...['src', 'tests', 'db', 'scripts', ':(exclude,glob)**/.DS_Store'],
  ]);
  if (ignored.length === 0) {
    return undefined;
  }
  // Uma linha por arquivo: de onde vem a regra, a regra e o arquivo.
  return (await captureLines('git', ['check-ignore', '-v', '--', ...ignored])).join('\n');
}

/** Roda todos, mesmo que um falhe, e só no fim mostra o que cada um encontrou. */
async function runChecks() {
  console.log('\n▸ Verificadores');
  const failures = [];
  for (const { name, execute } of checks) {
    const problem = await execute();
    console.log(`  ${name}: ${problem === undefined ? 'ok' : 'falhou'}`);
    if (problem !== undefined) {
      failures.push({ name, problem });
    }
  }
  for (const { name, problem } of failures) {
    console.error(`\n── ${name} ──\n${problem}`);
  }
  if (failures.length > 0) {
    throw new HarnessError(`Gates reprovados: ${failures.map(({ name }) => name).join(', ')}.`);
  }
}

async function step(description, command, args, env) {
  console.log(`\n▸ ${description}`);
  if ((await run(command, args, env)) !== 0) {
    throw new HarnessError(`Gates reprovados: ${description}.`);
  }
}

/** Entre a escolha das portas e a subida, outro programa pode pegar uma delas. */
async function startOnFreePorts() {
  for (let attempt = 1; ; attempt++) {
    const [port, dbPort] = await findFreePorts(2);
    const stack = gatesStack({ port, dbPort });
    try {
      await startStack(stack);
      return stack;
    } catch (error) {
      if (!(error instanceof PortTakenError) || attempt === startAttempts) {
        throw error;
      }
      console.log(`\n${error.message} Tentando com outras portas.`);
    }
  }
}

async function runTests() {
  const stack = await startOnFreePorts();
  const env = { ...process.env, GATES_PORT: stack.port, GATES_DB_PORT: stack.dbPort };
  // Em execuções separadas: numa só, o reinício derrubaria a stack no meio dos outros testes.
  await step('Testes', 'npm', ['run', '-s', 'test', '--', '--project', 'main'], env);
  await step('Testes de reinício', 'npm', ['run', '-s', 'test', '--', '--project', 'restart'], env);
}

/** Sem isto, o log que explica a falha some com os containers. */
async function saveLogs() {
  const logs = await readLogs(gatesStack());
  if (logs === '') {
    return;
  }
  // Data e hora locais: 2026-12-14_15-30-05.
  const file = `logs/gates/${new Date().toLocaleString('sv-SE').replace(' ', '_').replaceAll(':', '-')}.txt`;
  await mkdir(dirname(join(root, file)), { recursive: true });
  await writeFile(join(root, file), logs);
  console.log(`\nLogs do ambiente dos gates: ${file}`);
}

await main(async () => {
  checkNode();
  await checkDocker();
  await step('Dependências (npm ci)', 'npm', ['ci', '--no-audit', '--no-fund']);
  await runChecks();

  // O volume que uma execução com falha deixou para investigação.
  await stopStack(gatesStack(), { wipeData: true });
  try {
    await runTests();
  } catch (error) {
    try {
      await saveLogs();
    } finally {
      await stopStack(gatesStack());
    }
    throw error;
  }
  await stopStack(gatesStack(), { wipeData: true });
  console.log('\nGates aprovados.');
});

// Os gates do projeto: verificadores e testes. Sai com 0 só se tudo passa.
import { capture, captureLines, HarnessError, main, run } from './lib.mjs';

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

async function step(description, command, args) {
  console.log(`\n▸ ${description}`);
  if ((await run(command, args)) !== 0) {
    throw new HarnessError(`Gates reprovados: ${description}.`);
  }
}

await main(async () => {
  await step('Dependências (npm ci)', 'npm', ['ci', '--no-audit', '--no-fund']);
  await runChecks();
  await step('Testes', 'npm', ['run', '-s', 'test', '--', '--project', 'main']);
  console.log('\nGates aprovados.');
});
